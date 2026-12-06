"use client";
import Image from "next/image";
import { useState } from "react";
import dynamic from "next/dynamic";
import { MdOutlineReply } from "react-icons/md";
import { HiOutlineFaceSmile } from "react-icons/hi2";
import { IoMdMore } from "react-icons/io";
import { useTime } from "@/app/hooks/useTime";
import type { Message } from "@/types/user.type";
import { getCompatibleVideoUrl, getVideoPosterUrl } from "@/utils/mediaUrl";
import { ReplyMessageDisplayText, ReplyMessageBubble } from "./ReplyMessage";
import styles from "./Messenger.module.scss";
const ImageVideoPreview = dynamic(() => import("@/components/Preview/ImageVideo"), { ssr: false });

function getId(id: unknown): string {
  if (!id) return "";
  if (typeof id === "string") return id;
  if (
    typeof id === "object" &&
    id !== null &&
    "_id" in id &&
    typeof (id as { _id: unknown })._id === "string"
  ) {
    return (id as { _id: string })._id;
  }
  return "";
}

type Props = {
  messages: Message[];
  replyMessages?: Message[];
  userId: string;
  senders: { _id: string; username: string; profilePicture?: string; fullName?: string }[];
  preview?: boolean;
  showNames?: boolean;
  onReply: (id: string) => void;
};
export default function MessageList({ messages, replyMessages = messages, userId, senders, preview = false, showNames = false, onReply }: Props) {
  const { formatTime } = useTime();
  const [previewMedia, setPreviewMedia] = useState<{src: string; type: "image" | "video"} | null>(null);
  const handleReplyClick = (replyToId: string) => {
    const el = document.getElementById(`message-${replyToId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      const messageBubble = el.querySelector(".message-bubble");
      if (messageBubble) {
        messageBubble.classList.add("ring-2", "ring-white");
        setTimeout(() => {
          messageBubble.classList.remove("ring-2", "ring-white");
        }, 1200);
      }
    }
  };

  const handleEmojiReaction = (messageId: string) => {
    console.log("Emoji reaction for message:", messageId);
  };

  return <>
    {
            messages.map((msg, index) => {
              const msgSenderId = getId(msg.senderId);
              const msgReceiverId = getId(msg.receiverId);
              const sender = senders.find(user => user._id === msgSenderId);
              const isCurrentUser = msgSenderId === userId;
              const showSenderName = showNames && !isCurrentUser && (index === 0 || getId(messages[index - 1].senderId) !== msgSenderId);
              const nextMsg =
                index < messages.length - 1
                  ? messages[index + 1]
                  : null;
              const isSameSenderAsNext = Boolean(
                nextMsg && getId(nextMsg.senderId) === msgSenderId
              );
              const showPartnerAvatar = !isCurrentUser && !isSameSenderAsNext;
              const messageKey = msg._id
                ? `${msg._id}-${index}`
                : `temp-${msg.senderId}-${index}`;
              const tooltipTime = formatTime(
                typeof msg.createdAt === "number"
                  ? new Date(msg.createdAt)
                  : !isNaN(Number(msg.createdAt))
                  ? new Date(Number(msg.createdAt))
                  : msg.createdAt,
                "HH:mm"
              );

              return (
                <div
                  key={messageKey}
                  id={`message-${msg._id}`}
                  className={`${styles.messageContainer} flex ${
                    isSameSenderAsNext ? "mb-1" : "mb-3"
                  } ${isCurrentUser ? "justify-end" : ""}`}
                >
                  <div className={`${styles.messageGroup} relative flex items-end`}>
                    {!isCurrentUser &&
                      (showPartnerAvatar ? (
                        <div
                          className={`w-8 h-8 rounded-full overflow-hidden mr-2.5 relative flex-shrink-0 self-end ${styles.avatarContainer}`}
                        >
                          {sender?.profilePicture ? (
                            <Image
                              src={sender?.profilePicture}
                              alt={sender?.username || "Người dùng"}
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-gray-600 flex items-center justify-center text-xs">
                              {(sender?.username || "?").charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="w-8 mr-2.5 flex-shrink-0" />
                      ))}

                    <div className={`flex-1 ${styles.action}`}>
                      {showSenderName && <small className="block text-xs text-gray-400 mb-1 ml-2">{sender?.username}</small>}
                      <div
                        className={`${styles.messageActions} ${
                          isCurrentUser
                            ? styles.currentUser
                            : styles.otherUser
                        } ${preview ? styles.compactActions : ""}`}
                      >
                        <button
                          type="button"
                          className={`${styles.messageActionBtn} ${styles.emojiBtn}`}
                          onClick={() => handleEmojiReaction(msg._id)}
                          title="Xem thêm"
                          aria-label="Xem thêm"
                        >
                          <IoMdMore size={preview ? 16 : 20} />
                        </button>

                        <button
                          type="button"
                          className={`${styles.messageActionBtn} ${styles.replyBtn}`}
                          onClick={() => onReply(msg._id)}
                          title="Trả lời tin nhắn"
                          aria-label="Trả lời tin nhắn này"
                        >
                          <MdOutlineReply size={preview ? 16 : 20} />
                        </button>

                        <button
                          type="button"
                          className={`${styles.messageActionBtn} ${styles.emojiBtn}`}
                          onClick={() => handleEmojiReaction(msg._id)}
                          title="Thêm emoji"
                          aria-label="Thêm emoji reaction"
                        >
                          <HiOutlineFaceSmile size={preview ? 16 : 20} />
                        </button>
                      </div>

                      <div
                        className={`flex flex-col ${
                          isCurrentUser ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          className={`flex flex-col ${styles.alo} ${
                            isCurrentUser ? "items-end" : "items-start"
                          } max-w-full gap-1`}
                        >
                          {msg.replyTo && (
                            <div
                              className="w-full flex flex-col mb-1"
                              style={{ marginTop: "20px" }}
                            >
                              <ReplyMessageDisplayText
                                replyTo={msg.replyTo}
                                availableUsers={senders}
                                messages={replyMessages}
                                userId={userId}
                                currentMessageSenderId={msgSenderId}
                              />
                              <div
                                className={`${styles.alo} cursor-pointer transition-opacity max-w-full`}
                                style={{
                                  marginBottom: "-20px",
                                  borderRadius: "18px",
                                }}
                                onClick={() => {
                                  const repliedMsgId =
                                    typeof msg.replyTo === "string"
                                      ? msg.replyTo
                                      : msg.replyTo &&
                                        typeof msg.replyTo === "object" &&
                                        "_id" in msg.replyTo
                                      ? (msg.replyTo as { _id: string })._id
                                      : undefined;
                                  if (repliedMsgId)
                                    handleReplyClick(repliedMsgId);
                                }}
                              >
                                <ReplyMessageBubble
                                  replyTo={msg.replyTo}
                                  messages={replyMessages}
                                  userId={userId}
                                  sender={msgSenderId}
                                  receiver={msgReceiverId}
                                />
                              </div>
                            </div>
                          )}

                          <div
                            className={`flex flex-col gap-1.5 ${
                              isCurrentUser ? "items-end" : "items-start"
                            }`}
                          >
                            {msg.message && (
                              <div
                                title={tooltipTime}
                                className={`message-bubble ${
                                  isCurrentUser ? "bg-blue-600" : "bg-[#333]"
                                } px-3 py-2 inline-block max-w-full w-fit`}
                                style={{
                                  zIndex: 2,
                                  borderRadius: (() => {
                                    const messageLength =
                                      msg.message?.length || 0;
                                    let borderRadius;

                                    if (messageLength <= 10) {
                                      borderRadius = 20;
                                    } else if (messageLength <= 30) {
                                      borderRadius = 18;
                                    } else if (messageLength <= 80) {
                                      borderRadius = 16;
                                    } else {
                                      borderRadius = 14;
                                    }

                                    if (msg.mediaUrl) {
                                      return isCurrentUser
                                        ? `${borderRadius}px ${borderRadius}px ${
                                            borderRadius - 12
                                          }px ${borderRadius}px`
                                        : `${borderRadius}px ${borderRadius}px ${borderRadius}px ${
                                            borderRadius - 12
                                          }px`;
                                    }
                                    return `${borderRadius}px`;
                                  })(),
                                }}
                              >
                                <p
                                  className={`${styles.text} text-white text-sm leading-relaxed`}
                                >
                                  {msg.message}
                                </p>
                              </div>
                            )}

                            {msg.mediaUrl && (
                              <div
                                title={tooltipTime}
                                className="overflow-hidden w-fit relative group"
                                style={{
                                  backgroundColor: "transparent",
                                  zIndex: 1,
                                  borderRadius: msg.message
                                    ? isCurrentUser
                                      ? "16px 5px 16px 16px"
                                      : "5px 16px 16px 16px"
                                    : "16px",
                                  marginTop: msg.message ? "-6px" : "0",
                                }}
                              >
                                <div
                                  className="absolute inset-0 pointer-events-none rounded-[inherit] opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                                  style={{ background: "rgba(0,0,0,0.08)" }}
                                />
                                <div className="transition-transform duration-200 group-hover:scale-[1.03]">
                                  {msg.mediaType === "image" ? (
                                    <Image
                                      src={msg.mediaUrl}
                                      alt="Shared image"
                                      width={200}
                                      height={150}
                                      className="object-cover cursor-pointer"
                                      style={{
                                        maxHeight: "200px",
                                        minHeight: "80px",
                                        maxWidth: "200px",
                                        width: "auto",
                                        height: "auto",
                                        display: "block",
                                        borderRadius: "inherit",
                                        background: "transparent",
                                      }}
                                      loading="lazy"
                                      onClick={() => {
                                        setPreviewMedia({
                                          src: msg.mediaUrl || "",
                                          type: "image",
                                        });
                                      }}
                                    />
                                  ) : msg.mediaType === "video" ? (
                                    <video
                                      src={getCompatibleVideoUrl(msg.mediaUrl)}
                                      poster={getVideoPosterUrl(msg.mediaUrl)}
                                      controls
                                      playsInline
                                      className="cursor-pointer object-cover"
                                      style={{
                                        maxHeight: "200px",
                                        minHeight: "80px",
                                        maxWidth: "200px",
                                        width: "auto",
                                        height: "auto",
                                        display: "block",
                                        borderRadius: "inherit",
                                        background: "transparent",
                                      }}
                                      preload="metadata"
                                      onClick={() => {
                                        setPreviewMedia({
                                          src: msg.mediaUrl || "",
                                          type: "video",
                                        });
                                      }}
                                    />
                                  ) : null}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
    }
    {previewMedia && <ImageVideoPreview src={previewMedia.src} type={previewMedia.type} onClose={() => setPreviewMedia(null)}/> }
  </>;
}
