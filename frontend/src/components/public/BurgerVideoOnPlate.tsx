import { useEffect, useRef, useState } from "react";

interface BurgerVideoOnPlateProps {
  className?: string;
}

const VERTEX_SHADER_SOURCE = `
  attribute vec2 aPosition;
  varying vec2 vTexCoord;
  void main() {
    vTexCoord = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

// Displays the full original video (all fire, smoke, sparks, and crisp bottom bun bread)
// with zero cut/blur around the burger, fading only the outermost frame edge + bottom-right watermark.
const FRAGMENT_SHADER_SOURCE = `
  precision mediump float;
  uniform sampler2D uTexture;
  varying vec2 vTexCoord;

  void main() {
    vec2 uv = vTexCoord;
    vec4 color = texture2D(uTexture, uv);

    // Smooth clean fade ONLY at the extreme outer 5-7% edges so no hard rectangle border appears,
    // while keeping 100% of the burger, bottom bread (uv.y >= 0.065), and original fire untouched.
    float fadeL = smoothstep(0.0, 0.07, uv.x);
    float fadeR = smoothstep(1.0, 0.93, uv.x);
    float fadeB = smoothstep(0.015, 0.068, uv.y);
    float fadeT = smoothstep(1.0, 0.91, uv.y);
    float borderFade = fadeL * fadeR * fadeB * fadeT;

    // Cleanly remove ONLY the bottom-right creator watermark (GUTO CRIATIVO in bottom-right corner)
    float wmX = smoothstep(0.71, 0.80, uv.x);
    float wmY = 1.0 - smoothstep(0.09, 0.17, uv.y);
    float watermarkMask = 1.0 - (wmX * wmY);

    float alpha = clamp(borderFade * watermarkMask, 0.0, 1.0);
    gl_FragColor = vec4(color.rgb * alpha, alpha);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export default function BurgerVideoOnPlate({
  className = "",
}: BurgerVideoOnPlateProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [useFallbackCssVideo, setUseFallbackCssVideo] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    let hasEnded = false;
    let rafId = 0;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
    });

    if (!gl) {
      setUseFallbackCssVideo(true);
      video.play().catch(() => {});
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
    if (!vs || !fs) {
      setUseFallbackCssVideo(true);
      video.play().catch(() => {});
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setUseFallbackCssVideo(true);
      video.play().catch(() => {});
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setUseFallbackCssVideo(true);
      video.play().catch(() => {});
      return;
    }

    gl.useProgram(program);

    const posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const aPos = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const drawFrame = () => {
      if (video.readyState < 2) return;
      const vw = video.videoWidth || 540;
      const vh = video.videoHeight || 960;
      if (canvas.width !== vw || canvas.height !== vh) {
        canvas.width = vw;
        canvas.height = vh;
        gl.viewport(0, 0, vw, vh);
      }

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        video,
      );
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const renderLoop = () => {
      if (document.visibilityState === "visible") {
        drawFrame();
      }
      if (!hasEnded) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    const handleEnded = () => {
      hasEnded = true;
      cancelAnimationFrame(rafId);
      drawFrame();
    };

    const tryPlayOnce = () => {
      if (!hasEnded) {
        video.play().catch(() => {});
      }
    };

    rafId = requestAnimationFrame(renderLoop);
    video.addEventListener("canplay", tryPlayOnce);
    video.addEventListener("ended", handleEnded);
    tryPlayOnce();

    return () => {
      cancelAnimationFrame(rafId);
      video.removeEventListener("canplay", tryPlayOnce);
      video.removeEventListener("ended", handleEnded);
      gl.deleteTexture(texture);
      gl.deleteBuffer(posBuffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <div className={`relative select-none pointer-events-none ${className}`}>
      {/* WebGL Canvas: Original crisp video & fire with outer edge fade + watermark masked out */}
      {!useFallbackCssVideo && (
        <canvas
          ref={canvasRef}
          className="relative z-10 w-full h-full block"
          aria-label="Gourmet flame burger animation"
        />
      )}

      {/* Plays ONCE on first mount / page refresh, stops cleanly on the final assembled frame */}
      <video
        ref={videoRef}
        src="/videos/burger%20video.mp4"
        autoPlay
        muted
        playsInline
        preload="auto"
        className={
          useFallbackCssVideo
            ? "relative z-10 w-full h-full object-contain"
            : "absolute inset-0 w-px h-px opacity-0 pointer-events-none"
        }
        style={
          useFallbackCssVideo
            ? {
                WebkitMaskImage:
                  "linear-gradient(to right, transparent 0%, #000 7%, #000 93%, transparent 100%), linear-gradient(to bottom, transparent 0%, #000 9%, #000 93%, transparent 100%)",
                WebkitMaskComposite: "source-in",
                maskImage:
                  "linear-gradient(to right, transparent 0%, #000 7%, #000 93%, transparent 100%)",
              }
            : undefined
        }
      />
    </div>
  );
}
