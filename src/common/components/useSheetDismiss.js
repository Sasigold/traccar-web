import { useRef } from 'react';
import { reducedMotion } from '../theme/motion';
import { motion } from '../theme/tokens';

const DISTANCE = 110;
const FLICK = 0.5; // px per ms

// MOB-01: a bottom sheet that follows the finger from its header and closes when pulled far
// enough or flicked down. Spread the result on the sheet's header; the sheet is the closest
// .MuiPaper-root. The close button and the backdrop stay for everyone else.
const useSheetDismiss = (onClose) => {
  const dragRef = useRef(null);

  const move = (paper, offset) => {
    paper.style.transition = 'none';
    paper.style.transform = `translateY(${offset}px)`;
  };
  const end = (event, cancelled) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag?.moved) return;
    const offset = Math.max(0, event.clientY - drag.startY);
    const speed = offset / Math.max(1, event.timeStamp - drag.startTime);
    if (!cancelled && (offset > DISTANCE || (speed > FLICK && offset > 24))) {
      onClose();
      return;
    }
    drag.paper.style.transition = reducedMotion()
      ? 'none'
      : `transform ${motion.duration.enter}ms ${motion.easing.emphasized}`;
    drag.paper.style.transform = 'none';
  };

  return {
    style: { touchAction: 'none' },
    onPointerDown: (event) => {
      if (event.button > 0 || event.target.closest('button, a, input')) return;
      dragRef.current = {
        id: event.pointerId,
        startY: event.clientY,
        startTime: event.timeStamp,
        paper: event.currentTarget.closest('.MuiPaper-root'),
        moved: false,
      };
      // Captured from the start: a fast mouse leaves the header before the first move.
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event) => {
      const drag = dragRef.current;
      if (!drag?.paper || drag.id !== event.pointerId) return;
      const offset = event.clientY - drag.startY;
      if (!drag.moved) {
        if (offset < 6) return;
        drag.moved = true;
      }
      move(drag.paper, Math.max(0, offset));
    },
    onPointerUp: (event) => end(event, false),
    onPointerCancel: (event) => end(event, true),
  };
};

export default useSheetDismiss;
