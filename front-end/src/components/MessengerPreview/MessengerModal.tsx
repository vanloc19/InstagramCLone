"use client";

import { useEffect, useRef, useState } from "react";
import MessengerComponent from "../Messenger";
import styles from "./MessengerPreview.module.scss";

type MessengerModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

export default function MessengerModal({
  isOpen,
  onClose,
}: MessengerModalProps) {
  const ringtoneRef = useRef<HTMLAudioElement | null>(null);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    if (isOpen) {
      setShouldRender(true);
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
    } else {
      setIsVisible(false);
      timer = setTimeout(() => {
        setShouldRender(false);
      }, 240);
    }

    return () => {
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      if (timer) clearTimeout(timer);
    };
  }, [isOpen]);

  if (!shouldRender) return null;

  const handleClose = () => {
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      // Nếu đang ở /messages hoặc /messages?id=... thì về gốc (hoặc path cha)
      if (url.pathname === "/messages") {
        window.history.replaceState(null, "", "/");
      } else {
        url.searchParams.delete("id");
        window.history.replaceState(null, "", url.pathname + url.search);
      }
    }
    onClose();
  };

  return (
    <div
      className={`${styles.modalWrapper} ${
        isVisible ? styles.modalOpen : styles.modalEnteringOrClosed
      }`}
    >
      <div className="flex-1 min-h-0 overflow-hidden relative w-full h-full">
        <MessengerComponent
          isModal={true}
          preview={true}
          ringtoneRef={ringtoneRef}
          onClose={handleClose}
        />
      </div>
    </div>
  );
}
