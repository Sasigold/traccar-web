import { Buffer } from 'node:buffer';
import { test, expect, axe, formatViolations, gotoReady, settleAnimations } from './fixtures';
import { fakeFleet, writeMode } from './fakeFleet';

// BIZ-05: the SIM inventory: the carrier's list in or a card typed by hand, a card put in a device.
const platformAdmin = {
  profile: { id: 'p0', org_id: 'o0', role: 'owner' },
  permissions: ['customers.read', 'customers.manage'],
};

test('a carrier list is imported and a SIM put in a device', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the same table on a phone');
  await writeMode(page);
  const fleet = await fakeFleet(page, {
    users: { 1: platformAdmin },
    tables: { sim_cards: [], customers: [], customer_users: [], device_registry: [] },
  });
  await gotoReady(page, '/admin/sims');
  const csv =
    'ICCID,מספר טלפון,ספק\n8997201000000000001,0521234567,Partner\n123,0520000000,Partner\n';
  await page.locator('input[type=file]').setInputFiles({
    name: 'sims.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  });
  await expect(page.getByText('יובאו 1 כרטיסים. 1 שורות דולגו')).toBeVisible();
  expect(fleet.tables.sim_cards).toEqual([
    expect.objectContaining({
      iccid: '8997201000000000001',
      msisdn: '0521234567',
      carrier: 'Partner',
    }),
  ]);
  await page.getByRole('combobox', { name: 'מכשיר' }).click();
  await page.getByRole('option', { name: 'Delivery Van' }).click();
  await expect.poll(() => fleet.tables.sim_cards[0].traccar_device_id).toBe(1);
});

test('a SIM card is added by hand, on a phone too', async ({ page }) => {
  await writeMode(page);
  const fleet = await fakeFleet(page, {
    users: { 1: platformAdmin },
    tables: {
      sim_cards: [{ iccid: '8997201000000000001', status: 'active', traccar_device_id: 1 }],
      customers: [],
      customer_users: [],
      device_registry: [],
    },
    defaults: { sim_cards: { status: 'stock' } },
  });
  await gotoReady(page, '/admin/sims');
  await page.getByRole('button', { name: 'הוספת כרטיס SIM' }).click();
  const dialog = page.getByRole('dialog', { name: 'הוספת כרטיס SIM' });
  const iccid = dialog.getByLabel('ICCID');
  const phone = dialog.getByLabel('טלפון');
  const add = dialog.getByRole('button', { name: 'הוספה', exact: true });
  await expect(add).toBeDisabled();
  await settleAnimations(page);
  const { violations } = await axe(page).include('[role=dialog]').analyze();
  expect(violations, formatViolations(violations)).toEqual([]);

  await iccid.fill('12345');
  await phone.fill('abc');
  await expect(dialog.getByText('ICCID לא תקין: 18 עד 22 ספרות')).toBeVisible();
  await iccid.fill('8997 2010 0000 0000 001');
  await expect(dialog.getByText('מספר טלפון לא תקין: 7 עד 15 ספרות')).toBeVisible();
  await phone.fill('052-123-4567');
  await expect(dialog.getByText('כבר קיים: 8997201000000000001')).toBeVisible();
  await expect(add).toBeDisabled();

  await iccid.fill('8997 2010 0000 0000 002');
  await dialog.getByLabel('ספק').fill('Partner');
  await page.keyboard.press('Tab');
  // A device that has a card is not offered.
  await dialog.getByRole('combobox', { name: 'מכשיר' }).click();
  await expect(page.getByRole('option').first()).toBeVisible();
  await expect(page.getByRole('option', { name: 'Delivery Van' })).toHaveCount(0);
  const option = page.getByRole('option').first();
  await option.click();
  await add.click();

  await expect(page.getByText('כרטיס 8997201000000000002 נוסף לרשימה')).toBeVisible();
  await expect(dialog).toBeHidden();
  expect(fleet.tables.sim_cards).toHaveLength(2);
  expect(fleet.tables.sim_cards[1]).toMatchObject({
    iccid: '8997201000000000002',
    msisdn: '0521234567',
    carrier: 'Partner',
    traccar_device_id: expect.any(Number),
  });
  await expect(page.getByRole('cell', { name: '8997201000000000002', exact: true })).toBeVisible();
});

test('a card someone else listed meanwhile is reported on its field', async ({ page }) => {
  await writeMode(page);
  const fleet = await fakeFleet(page, {
    users: { 1: platformAdmin },
    tables: { sim_cards: [], customers: [], customer_users: [], device_registry: [] },
  });
  await gotoReady(page, '/admin/sims');
  let key = 'iccid';
  await page.route('**/rest/v1/sim_cards*', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({
            code: '23505',
            message: 'duplicate key value violates unique constraint',
            details: `Key (${key})=(1) already exists.`,
          }),
        })
      : route.fallback(),
  );
  await page.getByRole('button', { name: 'הוספת כרטיס SIM' }).click();
  const dialog = page.getByRole('dialog', { name: 'הוספת כרטיס SIM' });
  const add = dialog.getByRole('button', { name: 'הוספה', exact: true });
  await dialog.getByLabel('ICCID').fill('8997201000000000001');
  await add.click();
  await expect(dialog.getByText('כבר קיים: 8997201000000000001')).toBeVisible();
  key = 'traccar_device_id';
  await add.click();
  await expect(dialog.getByText('במכשיר הזה כבר יש כרטיס SIM')).toBeVisible();
  expect(fleet.tables.sim_cards).toHaveLength(0);
});

test('a SIM card is edited and deleted', async ({ page }) => {
  await writeMode(page);
  const fleet = await fakeFleet(page, {
    users: { 1: platformAdmin },
    tables: {
      sim_cards: [
        {
          iccid: '8997201000000000001',
          carrier: 'Partner',
          status: 'active',
          traccar_device_id: 1,
        },
        { iccid: '8997201000000000002', status: 'stock', traccar_device_id: null },
      ],
      customers: [],
      customer_users: [],
      device_registry: [],
    },
  });
  await gotoReady(page, '/admin/sims');
  await page.getByRole('button', { name: 'עריכה 8997201000000000001' }).click();
  const dialog = page.getByRole('dialog', { name: 'עריכת כרטיס SIM' });
  // Its own ICCID and device are not "taken"; another card's ICCID is.
  await expect(dialog.getByRole('combobox', { name: 'מכשיר' })).toHaveValue(/Delivery Van/);
  const save = dialog.getByRole('button', { name: 'שמירה' });
  await expect(save).toBeEnabled();
  await dialog.getByLabel('ICCID').fill('8997201000000000002');
  await expect(save).toBeDisabled();
  await dialog.getByLabel('ICCID').fill('8997201000000000003');
  await dialog.getByLabel('טלפון').fill('0521234567');
  await save.click();
  await expect(page.getByText('כרטיס 8997201000000000003 נשמר')).toBeVisible();
  expect(fleet.tables.sim_cards).toHaveLength(2);
  expect(fleet.tables.sim_cards[0]).toMatchObject({
    iccid: '8997201000000000003',
    msisdn: '0521234567',
    carrier: 'Partner',
    status: 'active',
    traccar_device_id: 1,
  });

  await page.getByRole('button', { name: 'עריכה 8997201000000000003' }).click();
  await dialog.getByRole('button', { name: 'מחיקה' }).click();
  const confirm = page.getByRole('dialog', { name: 'למחוק את כרטיס 8997201000000000003?' });
  await expect(confirm.getByText('הכרטיס משויך למכשיר Delivery Van')).toBeVisible();
  await confirm.getByRole('button', { name: 'ביטול' }).click();
  expect(fleet.tables.sim_cards).toHaveLength(2);
  await dialog.getByRole('button', { name: 'מחיקה' }).click();
  await confirm.getByRole('button', { name: 'מחיקה' }).click();
  await expect(page.getByText('כרטיס 8997201000000000003 נמחק')).toBeVisible();
  expect(fleet.tables.sim_cards.map((row) => row.iccid)).toEqual(['8997201000000000002']);
});
