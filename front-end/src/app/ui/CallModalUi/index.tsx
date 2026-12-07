"use client";

import Image from "next/image";
import { MutableRefObject, useEffect, useState } from "react";
import {
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  Phone,
  PhoneOff,
  UserPlus,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import styles from "./CallModalUi.module.scss";

export type CallEndedInfo = {
  title: string;
  durationSeconds: number;
};

type CallModalUiProps = {
  callerInfo: {
    profilePicture: string;
    username: string;
    fullName?: string;
  };
  handleEndCallLocal: () => void;
  handleCloseWindow?: () => void;
  handleCallBack?: () => void;
  restartingCall?: boolean;
  micMuted: boolean;
  handleToggleVideo: () => void;
  handleToggleMic: () => void;
  handleToggleScreenShare?: () => void;
  canShareScreen?: boolean;
  isScreenSharing?: boolean;
  isRemoteScreenSharing?: boolean;
  audioBlocked?: boolean;
  onUnlockAudio?: () => void;
  callStatus: string;
  elapsedSeconds?: number;
  isConnected?: boolean;
  endedInfo?: CallEndedInfo | null;
  videoOff: boolean;
  remoteAudioRef: MutableRefObject<HTMLAudioElement | null>;
  localVideoRef: MutableRefObject<HTMLVideoElement | null>;
  remoteVideoRef: MutableRefObject<HTMLVideoElement | null>;
  callType: "audio" | "video" | null;
  isRemoteVideoOff: boolean;
  onAddPeople?: () => void;
};

function formatClock(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export default function CallModalUi({
  callerInfo,
  handleEndCallLocal,
  handleCloseWindow,
  handleCallBack,
  restartingCall = false,
  micMuted,
  handleToggleVideo,
  handleToggleMic,
  handleToggleScreenShare,
  canShareScreen = false,
  isScreenSharing = false,
  isRemoteScreenSharing = false,
  audioBlocked = false,
  onUnlockAudio,
  callStatus,
  elapsedSeconds = 0,
  isConnected = false,
  endedInfo = null,
  videoOff,
  remoteAudioRef,
  localVideoRef,
  remoteVideoRef,
  callType,
  isRemoteVideoOff,
  onAddPeople,
}: CallModalUiProps) {
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);

  const displayName = callerInfo.fullName?.trim() || callerInfo.username || "Người dùng";
  const avatarSrc = callerInfo.profilePicture || "/user.jpg";

  useEffect(() => {
    const checkRemoteVideo = () => {
      if (remoteVideoRef.current && remoteVideoRef.current.srcObject) {
        const videoTracks = (
          remoteVideoRef.current.srcObject as MediaStream
        ).getVideoTracks();
        setHasRemoteVideo(
          videoTracks.length > 0 && (!isRemoteVideoOff || isRemoteScreenSharing)
        );
      } else {
        setHasRemoteVideo(false);
      }
    };
    checkRemoteVideo();

    const remoteVideoEl = remoteVideoRef.current;
    if (remoteVideoEl) {
      remoteVideoEl.addEventListener("loadedmetadata", checkRemoteVideo);
      remoteVideoEl.addEventListener("playing", checkRemoteVideo);
    }

    return () => {
      if (remoteVideoEl) {
        remoteVideoEl.removeEventListener("loadedmetadata", checkRemoteVideo);
        remoteVideoEl.removeEventListener("playing", checkRemoteVideo);
      }
    };
  }, [isRemoteVideoOff, isRemoteScreenSharing, remoteVideoRef]);

  // Facebook Messenger "Cuộc gọi đã kết thúc" view
  if (endedInfo) {
    return (
      <div className={styles.container} data-call-state="ended">
        <div className={styles.topBar}>
          <div />
          <button
            type="button"
            aria-label="Đóng cửa sổ cuộc gọi"
            className={styles.closeBtn}
            onClick={handleCloseWindow || handleEndCallLocal}
          >
            <X size={20} />
          </button>
        </div>

        <div className={styles.endedScreen}>
          <div className={styles.avatarRing}>
            <Image
              src={avatarSrc}
              alt={displayName}
              fill
              sizes="120px"
              className="object-cover"
            />
          </div>
          <h2 className={styles.fallbackName}>{displayName}</h2>
          <p className={styles.fallbackStatus} data-call-ended-title>
            {endedInfo.title}
          </p>
          <p className={styles.endedDuration} data-call-ended-duration>
            {formatClock(endedInfo.durationSeconds)}
          </p>

          <div className={styles.endedActions}>
            {handleCallBack && (
              <div className={styles.endedActionItem}>
                <button
                  type="button"
                  className={styles.endedBtnCallback}
                  onClick={handleCallBack}
                  disabled={restartingCall}
                  aria-label="Gọi lại"
                  title="Gọi lại"
                >
                  {callType === "video" ? <Video size={24} /> : <Phone size={24} />}
                </button>
                <span>{restartingCall ? "Đang gọi..." : "Gọi lại"}</span>
              </div>
            )}

            <div className={styles.endedActionItem}>
              <button
                type="button"
                className={styles.endedBtnClose}
                onClick={handleCloseWindow || handleEndCallLocal}
                aria-label="Đóng"
                title="Đóng"
              >
                <X size={24} />
              </button>
              <span>Đóng</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const showRemoteStream = hasRemoteVideo && (!isRemoteVideoOff || isRemoteScreenSharing);
  const showLocalPip = !videoOff || isScreenSharing;

  return (
    <div className={styles.container} data-call-state="active">
      {/* Floating top bar */}
      <div className={styles.topBar}>
        <div className={styles.peerBadge}>
          <div className={styles.peerAvatarSmall}>
            <Image
              src={avatarSrc}
              alt={displayName}
              fill
              sizes="38px"
              className="object-cover"
            />
          </div>
          <div className={styles.peerMeta}>
            <strong>{displayName}</strong>
            <span>{isConnected ? formatClock(elapsedSeconds) : callStatus}</span>
          </div>
        </div>

        <div className={styles.topRight}>
          {isScreenSharing && (
            <span className={styles.sharingPill}>
              <MonitorUp size={14} />
              Đang chia sẻ màn hình
            </span>
          )}
          {!isScreenSharing && isRemoteScreenSharing && (
            <span className={styles.sharingPill}>
              <MonitorUp size={14} />
              {displayName} đang chia sẻ màn hình
            </span>
          )}
          <button
            type="button"
            aria-label="Kết thúc cuộc gọi"
            className={styles.closeBtn}
            onClick={handleEndCallLocal}
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Full-bleed video stage */}
      <div className={styles.stage}>
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          muted
          className={`${styles.remoteVideo} ${
            isRemoteScreenSharing ? styles.remoteVideoContain : ""
          } ${showRemoteStream ? "block" : "hidden"}`}
        />

        {!showRemoteStream && (
          <div className={styles.fallbackCenter}>
            <div className={styles.avatarRing}>
              <Image
                src={avatarSrc}
                alt={displayName}
                fill
                sizes="120px"
                className="object-cover"
              />
            </div>
            <h2 className={styles.fallbackName}>{displayName}</h2>
            <p className={styles.fallbackStatus}>
              {isConnected ? formatClock(elapsedSeconds) : callStatus}
            </p>
            {micMuted && <div className={styles.mutedChip}>Micro của bạn đang tắt</div>}
            {callType === "video" && isRemoteVideoOff && isConnected && (
              <p className={styles.fallbackStatus}>Đối phương đang tắt camera</p>
            )}
          </div>
        )}

        {/* PiP local camera / screen share preview */}
        <div className={`${styles.localPip} ${showLocalPip ? "block" : "hidden"}`}>
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`${styles.localVideo} ${
              isScreenSharing ? styles.localVideoUnmirrored : ""
            }`}
          />
          <span className={styles.pipLabel}>
            {isScreenSharing ? "Màn hình của bạn" : "Bạn"}
          </span>
        </div>
      </div>

      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Floating Facebook Messenger bottom control dock */}
      <div className={styles.controlDockWrap}>
        {audioBlocked && onUnlockAudio && (
          <button
            type="button"
            onClick={onUnlockAudio}
            className={styles.sharingPill}
            style={{ pointerEvents: "auto", cursor: "pointer", border: 0 }}
          >
            Bấm để bật loa cuộc gọi
          </button>
        )}
        <div className={styles.controlDock}>
          <button
            type="button"
            className={`${styles.controlBtn} ${micMuted ? styles.controlBtnMuted : ""}`}
            onClick={handleToggleMic}
            title={micMuted ? "Bật micro" : "Tắt micro"}
            aria-label={micMuted ? "Bật micro" : "Tắt micro"}
            aria-pressed={micMuted}
          >
            {micMuted ? <MicOff size={21} /> : <Mic size={21} />}
          </button>

          <button
            type="button"
            className={`${styles.controlBtn} ${
              videoOff && !isScreenSharing ? styles.controlBtnMuted : ""
            }`}
            onClick={handleToggleVideo}
            title={videoOff ? "Bật camera" : "Tắt camera"}
            aria-label={videoOff ? "Bật camera" : "Tắt camera"}
            aria-pressed={!videoOff}
          >
            {videoOff && !isScreenSharing ? <VideoOff size={21} /> : <Video size={21} />}
          </button>

          {canShareScreen && handleToggleScreenShare && (
            <button
              type="button"
              className={`${styles.controlBtn} ${
                isScreenSharing ? styles.controlBtnActive : ""
              }`}
              onClick={handleToggleScreenShare}
              title={isScreenSharing ? "Dừng chia sẻ màn hình" : "Chia sẻ màn hình"}
              aria-label={isScreenSharing ? "Dừng chia sẻ màn hình" : "Chia sẻ màn hình"}
              aria-pressed={isScreenSharing}
            >
              {isScreenSharing ? <MonitorOff size={21} /> : <MonitorUp size={21} />}
            </button>
          )}

          <button
            type="button"
            className={styles.controlBtn}
            title="Thêm người"
            aria-label="Thêm người"
            onClick={onAddPeople}
            disabled={!onAddPeople}
          >
            <UserPlus size={20} />
          </button>

          <button
            type="button"
            className={`${styles.controlBtn} ${styles.controlBtnEnd}`}
            onClick={handleEndCallLocal}
            title="Kết thúc cuộc gọi"
            aria-label="Kết thúc cuộc gọi"
          >
            <PhoneOff size={21} />
          </button>
        </div>
      </div>
    </div>
  );
}
