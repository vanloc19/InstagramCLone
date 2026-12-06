import React from "react";
import { SendHorizontal, Smile, Image as ImageIcon } from "lucide-react";
import styles from "./Messenger.module.scss";
import InputStory from "../Modal/Story/StoryInput";
import { ReplyMessageDisplayText, ReplyMessageBubble } from "./ReplyMessage";
import type { Message } from "@/types/user.type";
import Image from "next/image";

export type MessageInputProps = {
  inputLabel?: string;
  message: string;
  setMessage: (value: string) => void;
  handleSendMessage: () => void;
  handleKeyPress: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  inputStory?: boolean;
  // --- Reply feature ---
  replyTo?: string | null;
  clearReplyTo?: () => void;
  messages?: Message[];
  availableUsers?: { _id: string; username: string; fullName?: string }[];
  userId?: string;
  // Thêm các props cho file upload
  file?: File | null;
  setFile?: (f: File | null) => void;
  filePreview?: string | null;
  setFilePreview?: (url: string | null) => void;
  fileInputRef?: React.RefObject<HTMLInputElement | null>;
  // Thêm prop để nhận mediaType của replyTo
  replyToMediaType?: string;
};

export default function MessageInput({
  inputLabel,
  message,
  setMessage,
  handleSendMessage,
  handleKeyPress,
  inputStory = false,
  replyTo,
  clearReplyTo,
  messages = [],
  availableUsers = [],
  userId = "",
  file,
  setFile,
  filePreview,
  setFilePreview,
  fileInputRef,
  replyToMediaType,
}: MessageInputProps) {
  if (inputStory) {
    // Giao diện tối giản cho story: input ở giữa, heart icon, send button
    return (
      <InputStory
        message={message}
        setMessage={setMessage}
        handleSendMessage={handleSendMessage}
        handleKeyPress={handleKeyPress}
      />
    );
  }

  // Thêm logic chọn file, preview, và nút gửi file ở đây
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!setFile || !setFilePreview) return;
    const file = e.target.files?.[0] || null;
    setFile(file);
    if (file) {
      const url = URL.createObjectURL(file);
      setFilePreview(url);
    } else {
      setFilePreview(null);
    }
  };

  return (
    <div
      className={`border-t border-[#222] bg-[#111] ${styles.messageInput}`}
    >
      {/* Reply preview below input */}
      {replyTo && (
        <div className="flex items-center mb-2 bg-[#232323] rounded-lg px-3 py-2 relative overflow-hidden justify-start">
          <div className="flex-1 min-w-0">
            {replyToMediaType === "image" ? (
              <>
                <ReplyMessageDisplayText
                  replyTo={replyTo}
                  availableUsers={availableUsers}
                  messages={messages}
                  userId={userId}
                  isPreview={true}
                  currentMessageSenderId={userId}
                />
                <p className="text-[13px] text-gray-300 font-medium mb-0.5">
                  Hình ảnh
                </p>
              </>
            ) : replyToMediaType === "video" ? (
              <>
                <ReplyMessageDisplayText
                  replyTo={replyTo}
                  availableUsers={availableUsers}
                  messages={messages}
                  userId={userId}
                  isPreview={true}
                  currentMessageSenderId={userId}
                />
                <p className="text-[13px] text-gray-300 font-medium mb-0.5">
                  Video
                </p>
              </>
            ) : (
              <>
                <ReplyMessageDisplayText
                  replyTo={replyTo}
                  availableUsers={availableUsers}
                  messages={messages}
                  userId={userId}
                  isPreview={true}
                  currentMessageSenderId={userId}
                />
                {/* FIXED: Bọc ReplyMessageBubble trong div để luôn căn trái */}
                <div style={{ display: "flex", justifyContent: "flex-start" }}>
                  <ReplyMessageBubble
                    replyTo={replyTo}
                    messages={messages}
                    userId={userId}
                  />
                </div>
              </>
            )}
          </div>
          <button
            className="ml-2 text-gray-400 hover:text-red-400 text-xs px-1"
            onClick={clearReplyTo}
            title="Hủy trả lời"
            type="button"
          >
            ✕
          </button>
        </div>
      )}
      {/* Hiển thị preview file nếu có */}
      {filePreview && (
        <div className="mb-2 flex items-center gap-2">
          {file && file.type.startsWith("image/") && (
            <Image
              src={filePreview}
              alt="preview"
              width={96}
              height={96}
              className="max-h-24 rounded"
            />
          )}
          {file && file.type.startsWith("video/") && (
            <video src={filePreview} controls className="max-h-24 rounded" />
          )}
          <button
            className="ml-2 text-gray-400 hover:text-red-400 text-xs px-1"
            onClick={() => {
              if (setFile) setFile(null);
              if (setFilePreview) setFilePreview(null);
              if (fileInputRef && fileInputRef.current)
                fileInputRef.current.value = "";
            }}
            title="Xóa file"
            type="button"
          >
            ✕
          </button>
        </div>
      )}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-200 flex-shrink-0"
          aria-label="Emoji"
        >
          <Smile className="h-5 w-5" />
        </button>
        <div
          className={`flex-1 min-w-0 h-10 bg-[#1e1f24] rounded-full border border-[#30323a] focus-within:border-[#4b4f5c] flex items-center px-3.5 gap-2 transition-colors ${styles.fileInput}`}
        >
          <input
            type="text"
            aria-label={inputLabel}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Message..."
            className="flex-1 min-w-0 h-full bg-transparent text-white text-base md:text-sm leading-tight placeholder-[#8e8e93] focus:outline-none p-0 m-0"
          />
          <button
            className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-gray-200 flex-shrink-0"
            type="button"
            onClick={() =>
              fileInputRef &&
              fileInputRef.current &&
              fileInputRef.current.click()
            }
          >
            <ImageIcon className="h-5 w-5" style={{ cursor: "pointer" }} />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </button>
        </div>
        <button
          type="button"
          className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-200 flex-shrink-0"
          onClick={handleSendMessage}
          aria-label="Gửi tin nhắn"
        >
          {message || file ? (
            <SendHorizontal className="h-5 w-5 text-blue-500" />
          ) : (
            <SendHorizontal className="h-5 w-5" />
          )}
        </button>
      </div>
    </div>
  );
}
