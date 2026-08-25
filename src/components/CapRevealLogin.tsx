import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Fingerprint, LockKeyhole, ShieldCheck, User } from "lucide-react";
import { toast } from "sonner";

import officerFilm from "@/assets/officer-cap-removal-clean.webm.asset.json";
import officerPoster from "@/assets/officer-video-start.jpg";
import emblemImage from "@/assets/police-emblem.png";
import soudhaImage from "@/assets/vidhana-soudha-night.jpg";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const CLIP_SECONDS = 10.125;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const range = (value: number, start: number, end: number) =>
  clamp((value - start) / (end - start));
const smoothstep = (value: number) => value * value * (3 - 2 * value);

export function CapRevealLogin() {
  const sequenceRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [progress, setProgress] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [clock, setClock] = useState("");

  useEffect(() => {
    const tick = () =>
      setClock(
        new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(new Date()),
      );
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Paint the scrubbed film into a canvas and remove its near-black studio
  // backdrop per pixel. Canvas compositing keeps the officer transparent even
  // while the underlying video is being seeked frame-by-frame.
  useEffect(() => {
    let raf = 0;
    const paint = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas?.getContext("2d");
      if (video && canvas && context && video.videoWidth) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(video, 0, 0, canvas.width, canvas.height);

        const frame = context.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = frame.data;
        for (let index = 0; index < pixels.length; index += 4) {
          const red = pixels[index] ?? 0;
          const green = pixels[index + 1] ?? 0;
          const blue = pixels[index + 2] ?? 0;
          const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
          const brightest = Math.max(red, green, blue);
          const darkest = Math.min(red, green, blue);
          const chroma = brightest - darkest;
          // Hard studio key: the black field (and its blue compression blocks)
          // drops to zero, while anything that is genuinely the officer stays
          // 100% opaque. Only a two-step ramp remains for anti-aliased edges,
          // so the face, uniform and shoes never look see-through.
          const foregroundSignal = luminance + Math.max(0, chroma - 20) * 1.2;
          if (foregroundSignal <= 10) {
            pixels[index + 3] = 0;
            continue;
          }
          if (foregroundSignal >= 16) {
            pixels[index + 3] = 255;
            continue;
          }
          const edge = (foregroundSignal - 10) / 6;
          pixels[index + 3] = Math.round(255 * edge * edge * (3 - 2 * edge));

        }

        // Interior fill: flood the transparent region inward from the frame
        // border. Anything transparent that is NOT reachable from the border
        // (dark hair, shadowed skin, the black belt) is inside the officer, so
        // it is restored to fully solid. Real gaps — such as between the arm
        // and the torso — stay transparent because they connect to the border.
        const width = canvas.width;
        const height = canvas.height;
        const pixelCount = width * height;
        const outside = new Uint8Array(pixelCount);
        const stack = new Int32Array(pixelCount);
        let top = 0;
        const push = (position: number) => {
          if (outside[position] === 0 && (pixels[position * 4 + 3] ?? 0) < 24) {
            outside[position] = 1;
            stack[top++] = position;
          }
        };
        for (let x = 0; x < width; x += 1) {
          push(x);
          push((height - 1) * width + x);
        }
        for (let y = 0; y < height; y += 1) {
          push(y * width);
          push(y * width + width - 1);
        }
        while (top > 0) {
          const position = stack[--top] ?? 0;
          const x = position % width;
          const y = (position - x) / width;
          if (x > 0) push(position - 1);
          if (x < width - 1) push(position + 1);
          if (y > 0) push(position - width);
          if (y < height - 1) push(position + width);
        }
        for (let position = 0; position < pixelCount; position += 1) {
          const alphaIndex = position * 4 + 3;
          if (outside[position] === 1) {
            pixels[alphaIndex] = 0;
          } else if ((pixels[alphaIndex] ?? 0) < 24) {
            // Interior hole (hair, shadow, black belt) — restore it solid.
            pixels[alphaIndex] = 255;
          }

        }

        context.putImageData(frame, 0, 0);

      }
      raf = window.requestAnimationFrame(paint);
    };
    raf = window.requestAnimationFrame(paint);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    let frame = 0;
    let target = 0;
    let rendered = 0;

    const measure = () => {
      const sequence = sequenceRef.current;
      if (!sequence) return;
      const travel = sequence.offsetHeight - window.innerHeight;
      target = clamp(travel > 0 ? -sequence.getBoundingClientRect().top / travel : 0);
    };

    const render = () => {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      rendered += (target - rendered) * (reducedMotion ? 1 : 0.14);
      if (Math.abs(target - rendered) < 0.0002) rendered = target;
      setProgress(rendered);

      const video = videoRef.current;
      if (video && video.readyState >= 1) {
        const duration = Number.isFinite(video.duration) ? video.duration : CLIP_SECONDS;
        const filmProgress = smoothstep(range(rendered, 0.06, 0.62));
        const nextTime = filmProgress * Math.max(0, duration - 0.08);
        if (Math.abs(video.currentTime - nextTime) > 0.016) video.currentTime = nextTime;
      }

      if (rendered !== target) frame = window.requestAnimationFrame(render);
      else frame = 0;
    };

    const update = () => {
      measure();
      if (!frame) frame = window.requestAnimationFrame(render);
    };

    measure();
    rendered = target;
    setProgress(target);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const reveal = smoothstep(range(progress, 0.64, 0.94));
  const intro = 1 - smoothstep(range(progress, 0.03, 0.2));
  const officerShift = smoothstep(range(progress, 0.58, 0.9));

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSigningIn(true);
    window.setTimeout(() => {
      setSigningIn(false);
      toast.success("Credentials verified", {
        description: "Secure duty session opened for Insp. Rakshith Gowda R.",
      });
    }, 1200);
  };

  return (
    <section ref={sequenceRef} className="relative h-[380vh] bg-navy-deep">
      <div className="sticky top-0 h-dvh min-h-[640px] overflow-hidden bg-navy-deep">
        <div
          className="pointer-events-none absolute inset-0 will-change-transform"
          style={{
            transform: `translate3d(0, ${progress * -6}%, 0) scale(${1.1 + progress * 0.06})`,
          }}
          aria-hidden
        >
          <img
            src={soudhaImage}
            alt=""
            width={1920}
            height={1088}
            className="absolute inset-0 h-full w-full object-cover object-[50%_35%]"
            style={{
              filter: `saturate(0.82) brightness(${0.92 - progress * 0.28}) blur(${1 + progress * 4}px)`,
            }}
          />
        </div>
        <div className="soudha-grade pointer-events-none absolute inset-0" aria-hidden />
        <div className="duty-architecture pointer-events-none absolute inset-0" aria-hidden />
        <div className="duty-light pointer-events-none absolute inset-0" aria-hidden />

        <header className="absolute inset-x-0 top-0 z-30 flex items-center justify-between px-5 py-5 sm:px-9 sm:py-7">
          <div className="flex items-center gap-3">
            <img src={emblemImage} alt="Karnataka State Police emblem" className="size-11 object-contain sm:size-14" />
            <div>
              <p className="font-display text-sm font-semibold text-gold-soft sm:text-base">ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್</p>
              <p className="mt-1 text-[0.58rem] tracking-[0.24em] text-muted-foreground uppercase">Secure Duty Network</p>
            </div>
          </div>
          <div className="hidden items-center gap-4 text-[0.62rem] tracking-[0.22em] text-muted-foreground uppercase sm:flex">
            <span className="flex items-center gap-2"><span className="status-dot" /> Protected connection</span>
            <span className="font-mono tracking-[0.18em] text-gold-soft tabular-nums">{clock} IST</span>
          </div>
        </header>

        <div
          className="pointer-events-none absolute inset-0 z-10 will-change-transform"
          style={{
            transform: `translate3d(${officerShift * -18}vw, 0, 0) scale(${1 - officerShift * 0.05})`,
            opacity: 1 - reveal * 0.06,
          }}
          aria-hidden
        >
          <video
            ref={videoRef}
            poster={officerPoster}
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            className="pointer-events-none absolute h-px w-px opacity-0"
          >
            <source src={officerFilm.url} type="video/webm" />
          </video>
          <canvas
            ref={canvasRef}
            className="officer-canvas absolute inset-0 h-full w-full object-contain object-bottom"
          />
        </div>

        <div className="duty-vignette pointer-events-none absolute inset-0 z-20" aria-hidden />

        <div
          className="absolute inset-x-0 bottom-9 z-30 flex flex-col items-center text-center"
          style={{ opacity: intro, transform: `translateY(${(1 - intro) * 14}px)` }}
        >
          <p className="font-display text-xs font-semibold tracking-[0.3em] text-gold-soft uppercase">Officer authentication</p>
          <p className="mt-2 text-[0.62rem] tracking-[0.22em] text-muted-foreground uppercase">Scroll to enter the duty terminal</p>
          <span className="mt-4 h-10 w-px bg-primary/60" />
        </div>

        <div
          className="absolute inset-y-0 right-0 z-40 flex w-full items-center px-4 sm:px-8 lg:w-[54%] lg:px-12 xl:px-20"
          style={{
            opacity: reveal,
            transform: `translate3d(${(1 - reveal) * 72}px, 0, 0)`,
            pointerEvents: reveal > 0.8 ? "auto" : "none",
          }}
        >
          <div className="terminal-panel mx-auto w-full max-w-[540px]">
            <div className="border-b border-border px-6 py-5 sm:px-8">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[0.6rem] font-semibold tracking-[0.25em] text-primary uppercase">Officer on record</p>
                  <h1 className="mt-2 text-xl font-semibold text-foreground sm:text-2xl">Insp. Rakshith Gowda R.</h1>
                  <p className="mt-1 text-xs text-muted-foreground">Crime Investigation Department · Bengaluru</p>
                </div>
                <ShieldCheck className="size-7 shrink-0 text-primary" aria-hidden />
              </div>
            </div>

            <div className="px-6 py-6 sm:px-8 sm:py-7">
              <div className="mb-6 grid grid-cols-3 gap-3 border-b border-border pb-5">
                <IdentityDatum label="Service ID" value="KSP / 21847" />
                <IdentityDatum label="Unit" value="CID Bengaluru" />
                <IdentityDatum label="Clearance" value="Level III" />
              </div>

              <div>
                <p className="text-[0.6rem] font-semibold tracking-[0.25em] text-primary uppercase">Secure access</p>
                <h2 className="mt-1 text-lg font-semibold text-foreground">Duty Terminal Sign-In</h2>
              </div>

              <form className="mt-5 space-y-4" onSubmit={submit}>
                <div className="space-y-2">
                  <Label htmlFor="service-id" className="text-xs font-medium text-muted-foreground">Service ID</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <Input id="service-id" name="serviceId" autoComplete="username" defaultValue="KSP/21847" required className="h-11 bg-secondary/60 pl-9" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="passcode" className="text-xs font-medium text-muted-foreground">Passcode</Label>
                  <div className="relative">
                    <LockKeyhole className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <Input id="passcode" name="passcode" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter secure passcode" required onKeyUp={(event) => setCapsOn(event.getModifierState?.("CapsLock") ?? false)} aria-describedby="passcode-hint" className="h-11 bg-secondary/60 px-9" />
                    <Button type="button" variant="ghost" size="icon" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? "Hide passcode" : "Show passcode"} className="absolute right-1 top-1/2 size-9 -translate-y-1/2 text-muted-foreground hover:text-primary">
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </Button>
                  </div>
                  <p id="passcode-hint" aria-live="polite" className="min-h-4 text-[0.65rem] tracking-[0.1em] text-accent uppercase">
                    {capsOn ? "Caps lock is on" : ""}
                  </p>
                </div>


                <div className="flex items-center justify-between gap-4 py-1 text-xs">
                  <label className="flex items-center gap-2 text-muted-foreground"><Checkbox id="trusted-terminal" /> Trust this terminal</label>
                  <a href="#recovery" className="text-primary hover:underline">Reset passcode</a>
                </div>

                <Button type="submit" disabled={signingIn} className="h-11 w-full bg-brass font-semibold tracking-[0.16em] text-primary-foreground uppercase shadow-[var(--shadow-brass)]">
                  {signingIn ? "Verifying…" : "Authenticate"}
                </Button>
                <Button type="button" variant="outline" onClick={() => toast("Biometric reader ready", { description: "Place your thumb on the registered terminal reader." })} className="h-11 w-full gap-2 border-primary/30 bg-transparent text-xs tracking-[0.14em] text-primary uppercase hover:bg-primary/10 hover:text-primary">
                  <Fingerprint className="size-4" aria-hidden /> Biometric entry
                </Button>
              </form>
            </div>

            <footer className="flex items-center justify-between border-t border-border px-6 py-3 text-[0.58rem] tracking-[0.12em] text-muted-foreground uppercase sm:px-8">
              <span>AES-256 encrypted</span><span>Session monitored</span>
            </footer>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 z-50 h-0.5 bg-border" aria-hidden>
          <div className="h-full bg-primary" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
    </section>
  );
}

function IdentityDatum({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[0.55rem] tracking-[0.16em] text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 truncate text-[0.68rem] font-semibold text-foreground sm:text-xs">{value}</p>
    </div>
  );
}