"use client";

import Image from "next/image";
import { UserRound } from "lucide-react";
import type { NoteItem } from "@/server/notes";
import styles from "./Notes.module.scss";

interface NotesTrayProps {
  currentUser?: {
    username?: string;
    fullName?: string;
    profilePicture?: string;
  } | null;
  ownNote: NoteItem | null;
  notes: NoteItem[];
  onClickOwnNote: () => void;
  onClickPeerNote: (note: NoteItem) => void;
}

export default function NotesTray({
  currentUser,
  ownNote,
  notes,
  onClickOwnNote,
  onClickPeerNote,
}: NotesTrayProps) {
  return (
    <section className={styles.notesTray} aria-label="Ghi chú">
      {/* Own note slot */}
      <button
        type="button"
        className={styles.noteCard}
        onClick={onClickOwnNote}
        aria-label={ownNote ? "Xem ghi chú của bạn" : "Tạo ghi chú mới"}
      >
        <span
          className={`${styles.trayBubble} ${
            ownNote ? "" : styles.trayBubblePlaceholder
          }`}
        >
          <span>{ownNote ? ownNote.content : "Thử thêm sự thật thú vị..."}</span>
        </span>
        <span className={styles.trayAvatar}>
          {currentUser?.profilePicture ? (
            <Image
              src={currentUser.profilePicture}
              alt="Ảnh đại diện của bạn"
              fill
              sizes="74px"
              className="object-cover"
            />
          ) : (
            <UserRound size={34} aria-hidden="true" />
          )}
        </span>
        <span className={styles.trayLabel}>Ghi chú của bạn</span>
      </button>

      {/* Active notes from peers */}
      {notes.map((note) => {
        const displayName =
          note.author.fullName?.trim() || note.author.username;
        return (
          <button
            key={note._id}
            type="button"
            className={styles.noteCard}
            onClick={() => onClickPeerNote(note)}
            aria-label={`Ghi chú của ${displayName}`}
          >
            <span className={styles.trayBubble}>
              <span>{note.content}</span>
            </span>
            <span className={styles.trayAvatar}>
              {note.author.profilePicture ? (
                <Image
                  src={note.author.profilePicture}
                  alt={displayName}
                  fill
                  sizes="74px"
                  className="object-cover"
                />
              ) : (
                <span className="text-lg font-semibold text-[#f5f5f5]">
                  {displayName.charAt(0).toUpperCase()}
                </span>
              )}
            </span>
            <span className={styles.trayLabel}>{displayName}</span>
          </button>
        );
      })}
    </section>
  );
}
