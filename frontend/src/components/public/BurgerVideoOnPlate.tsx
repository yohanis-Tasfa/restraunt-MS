import { useEffect, useRef, useState } from 'react';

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

// Masks watermark cleanly, removes yellow/orange background fire and dark outer frame
// with crisp edges (no blurry halos), and preserves 100% solid burger & bottom bun bread.
const FRAGMENT_SHADER_SOURCE = `
  precision mediump float;
  uniform sampler2D uTexture;
  uniform float uTime;
  varying vec2 vTexCoord;

  void main() {
    vec2 uv = vTexCoord;
    vec4 color = texture2D(uTexture, uv);

    // 1. Hide bottom-right watermark (GUTO CRIATIVO sits in bottom-right corner)
    float wmX = smoothstep(0.65, 0.77, uv.x);
    float wmY = 1.0 - smoothstep(0.08, 0.19, uv.y);
    float watermarkMask = 1.0 - (wmX * wmY);

    // 2. Time-tracked burger silhouette envelope (removes outer fire & glow behind/above the bun)
    //    Exploded (0..2.3s): crown ~0.91 -> Drops (2.3..4.1s) -> Assembled (4.1s+): crown ~0.785
    float dropP = smoothstep(2.25, 4.15, uTime);
    float topCrown = mix(0.905, 0.782, dropP);
    float botBase  = mix(0.072, 0.125, dropP);

    // Dome curve hugging sesame bun top arch
    float xFromCenter = abs(uv.x - 0.5);
    float domeDip = 0.175 * pow(clamp(xFromCenter / 0.35, 0.0, 1.0), 1.9);
    float maxTopY = (uv.y > 0.52) ? (topCrown - domeDip + 0.018) : topCrown;
    float topMask = 1.0 - smoothstep(maxTopY - 0.006, maxTopY + 0.014, uv.y);

    // Preserve full bottom toasted bread crispness (zero fade above botBase)
    float bottomMask = smoothstep(botBase - 0.022, botBase + 0.008, uv.y);

    // Horizontal contour envelope: widens for left crispy strip (v ~ 0.18..0.41) & tightens at buns
    float isMidLayer = smoothstep(0.15, 0.22, uv.y) * (1.0 - smoothstep(0.38, 0.46, uv.y));
    float leftWidth  = mix(0.355, 0.465, isMidLayer);
    float rightWidth = mix(0.355, 0.420, isMidLayer);
    float activeWidth = (uv.x < 0.5) ? leftWidth : rightWidth;
    float sideMask = 1.0 - smoothstep(activeWidth - 0.018, activeWidth + 0.012, xFromCenter);

    // 3. Sharpness-aware fire & dark background removal inside silhouette (reduces outer/gap fire flames)
    float d = 0.006;
    vec3 cL = texture2D(uTexture, clamp(uv - vec2(d, 0.0), 0.0, 1.0)).rgb;
    vec3 cR = texture2D(uTexture, clamp(uv + vec2(d, 0.0), 0.0, 1.0)).rgb;
    vec3 cU = texture2D(uTexture, clamp(uv + vec2(0.0, d), 0.0, 1.0)).rgb;
    vec3 cD = texture2D(uTexture, clamp(uv - vec2(0.0, d), 0.0, 1.0)).rgb;
    float grad = length(cR - cL) + length(cU - cD);

    float maxC = max(color.r, max(color.g, color.b));
    float minC = min(color.r, min(color.g, color.b));
    float chroma = maxC - minC;
    float luma = dot(color.rgb, vec3(0.299, 0.587, 0.114));

    // Identify soft out-of-focus background fire glow outside central burger mass
    float outerBand = smoothstep(0.25, 0.36, xFromCenter);
    float blurryWarmFire = step(0.16, color.r - color.b) *
                           step(0.28, luma) *
                           (1.0 - smoothstep(0.035, 0.09, grad)) *
                           outerBand;
    float fireSuppression = 1.0 - blurryWarmFire * 0.92;

    // Punch neutral dark void near outer gaps while protecting solid patty/bun center
    float neutralVoid = smoothstep(0.035, 0.09, maxC + chroma * 1.25);
    float burgerBodyProtection = (1.0 - smoothstep(0.21, 0.33, xFromCenter)) *
                                 smoothstep(botBase + 0.01, botBase + 0.07, uv.y) *
                                 (1.0 - smoothstep(maxTopY - 0.07, maxTopY, uv.y));
    float gapAlpha = max(neutralVoid, burgerBodyProtection);

    float alpha = watermarkMask * topMask * bottomMask * sideMask * fireSuppression * gapAlpha;
    alpha = clamp(alpha, 0.0, 1.0);

    gl_FragColor = vec4(color.rgb * alpha, alpha);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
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

export default function BurgerVideoOnPlate({ className = '' }: BurgerVideoOnPlateProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [useFallbackCssVideo, setUseFallbackCssVideo] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    let hasEnded = false;
    let rafId = 0;

    const gl = canvas.getContext('webgl', {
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
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTimeLoc = gl.getUniformLocation(program, 'uTime');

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

      if (uTimeLoc) {
        gl.uniform1f(uTimeLoc, video.currentTime || 0);
      }

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const renderLoop = () => {
      if (document.visibilityState === 'visible') {
        drawFrame();
      }
      if (!hasEnded) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    const handleEnded = () => {
      hasEnded = true;
      cancelAnimationFrame(rafId);
      // Draw final crisp assembled burger frame cleanly onto the plate and freeze
      drawFrame();
    };

    const tryPlayOnce = () => {
      if (!hasEnded) {
        video.play().catch(() => {});
      }
    };

    rafId = requestAnimationFrame(renderLoop);
    video.addEventListener('canplay', tryPlayOnce);
    video.addEventListener('ended', handleEnded);
    tryPlayOnce();

    return () => {
      cancelAnimationFrame(rafId);
      video.removeEventListener('canplay', tryPlayOnce);
      video.removeEventListener('ended', handleEnded);
      gl.deleteTexture(texture);
      gl.deleteBuffer(posBuffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <div className={`relative select-none pointer-events-none ${className}`}>
      {/* Subtle crisp plate contact shadow tucked directly beneath the bottom bread */}
      <div
        className="absolute left-1/2 -translate-x-1/2 bottom-[11.2%] w-[56%] h-[4.5%] rounded-full bg-black/80"
        style={{ filter: 'blur(4px)' }}
        aria-hidden="true"
      />

      {/* WebGL Crisp Watermark-Free & Fire-Suppressed Video Layer */}
      {!useFallbackCssVideo && (
        <canvas
          ref={canvasRef}
          className="relative z-10 w-full h-full block"
          aria-label="Gourmet burger presentation"
        />
      )}

      {/* Plays ONCE on initial mount / page refresh, then stops on the assembled burger */}
      <video
        ref={videoRef}
        src="/videos/burger%20video.mp4"
        autoPlay
        muted
        playsInline
        preload="auto"
        className={
          useFallbackCssVideo
            ? 'relative z-10 w-full h-full object-contain'
            : 'absolute inset-0 w-px h-px opacity-0 pointer-events-none'
        }
        style={
          useFallbackCssVideo
            ? {
                clipPath: 'inset(6% 8% 12% 8% round 24px)',
              }
            : undefined
        }
      />
    </div>
  );
}
