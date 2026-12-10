import React from "react";
import ImagelyfeLogo from "@/components/ImagelyfeLogo";

const Loading = () => {
  return (
    <div
      className="fixed inset-0 flex flex-col items-center justify-center"
      style={{
        zIndex: 10000,
        height: "100dvh",
        backgroundColor: "var(--ig-primary-background)",
        color: "var(--ig-primary-text)",
      }}
    >
      {/* Logo Imagelyfe */}
      <div className="mb-8 animate-pulse">
        <ImagelyfeLogo variant="boxed-icon" boxSize={76} iconSize={48} />
      </div>

      {/* Wordmark ở dưới */}
      <div className="absolute bottom-16 animate-pulse opacity-85">
        <ImagelyfeLogo
          variant="full"
          iconSize={22}
          fontSize="1.55rem"
          gap={7}
        />
      </div>
    </div>
  );
};

export default Loading;
