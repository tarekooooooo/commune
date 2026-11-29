import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";

// How far down one finger must drag the picture before letting go closes the viewer.
const SWIPE_TO_CLOSE_DISTANCE = 80;

/**
 * Shows one picture full screen on top of the app, so people never leave the page to look at it.
 * Built on the native <dialog>, which keeps focus inside, sits above everything and closes with
 * Escape. A click on the dark area or the close button also closes it; a click on the picture
 * zooms it in and out, and a downward swipe on the picture closes it. Focus goes back to
 * whatever opened it.
 */
export default function ImageViewer({
  src,
  alt,
  caption,
  onClose,
}: {
  src: string;
  alt: string;
  caption?: string;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const swipeStartY = useRef<number | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement as HTMLElement | null;
    // Older browsers and test environments may not have showModal().
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    // A touch that starts inside the viewer belongs to the viewer: keep it from
    // reaching the feed's pull-to-refresh listeners behind the open viewer.
    event.stopPropagation();
    const touch = event.touches[0];
    if (zoomed || event.touches.length !== 1 || !touch) return;
    swipeStartY.current = touch.clientY;
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    event.stopPropagation();
    const touch = event.touches[0];
    if (swipeStartY.current === null || event.touches.length !== 1 || !touch) {
      swipeStartY.current = null;
      setDragOffset(0);
      return;
    }
    setDragOffset(Math.max(0, touch.clientY - swipeStartY.current));
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    event.stopPropagation();
    const touch = event.changedTouches[0];
    if (swipeStartY.current === null || !touch) return;
    const distance = touch.clientY - swipeStartY.current;
    swipeStartY.current = null;
    setDragOffset(0);
    if (distance >= SWIPE_TO_CLOSE_DISTANCE) onClose();
  };

  const handleTouchCancel = () => {
    swipeStartY.current = null;
    setDragOffset(0);
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      className="viewer"
      aria-label={alt}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <button type="button" className="viewer-close" aria-label="Close image" onClick={onClose}>
        <Icon name="close" size={22} />
      </button>
      {/* eslint-disable-next-line jsx-a11y-x/click-events-have-key-events, jsx-a11y-x/no-static-element-interactions -- Clicking the dark area is a pointer shortcut; keyboard users close with Escape or the Close button. */}
      <div
        className="viewer-stage"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        style={
          dragOffset > 0
            ? {
                transform: `translateY(${dragOffset}px)`,
                opacity: Math.max(0.4, 1 - dragOffset / 400),
                // Follow the finger with no lag while swiping; letting go below
                // the threshold snaps back on the stage's CSS transition.
                transition: "none",
              }
            : undefined
        }
      >
        {/* eslint-disable-next-line jsx-a11y-x/click-events-have-key-events, jsx-a11y-x/no-noninteractive-element-interactions -- Click to zoom is a pointer extra; the picture is fully visible without it. */}
        <img
          className={`viewer-img${zoomed ? " is-zoomed" : ""}`}
          src={src}
          alt={alt}
          draggable={false}
          onClick={() => setZoomed((z) => !z)}
        />
      </div>
      {caption && <p className="viewer-caption">{caption}</p>}
    </dialog>,
    document.body,
  );
}
