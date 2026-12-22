"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    __twiggyLandingBooted?: boolean;
    __themeUrl?: string;
    ajax?: {
      url: string;
      nonce: string;
      strings: Record<string, string>;
    };
  }
}

export function LandingBootstrap() {
  useEffect(() => {
    if (!window.__twiggyLandingBooted) {
      window.__twiggyLandingBooted = true;

      const origDocAdd = document.addEventListener.bind(document);
      document.addEventListener = function (
        type: string,
        listener: EventListenerOrEventListenerObject,
        options?: boolean | AddEventListenerOptions,
      ) {
        if (type === "DOMContentLoaded" && document.readyState !== "loading") {
          try {
            if (typeof listener === "function") {
              listener.call(document, new Event("DOMContentLoaded"));
            } else {
              listener.handleEvent(new Event("DOMContentLoaded"));
            }
          } catch {}
          return;
        }
        return origDocAdd(type, listener, options);
      } as typeof document.addEventListener;

      const origWinAdd = window.addEventListener.bind(window);
      window.addEventListener = function (
        type: string,
        listener: EventListenerOrEventListenerObject,
        options?: boolean | AddEventListenerOptions,
      ) {
        if (type === "load" && document.readyState === "complete") {
          try {
            if (typeof listener === "function") {
              listener.call(window, new Event("load"));
            } else {
              listener.handleEvent(new Event("load"));
            }
          } catch {}
          return;
        }
        return origWinAdd(type, listener, options);
      } as typeof window.addEventListener;

      window.ajax = {
        url: "",
        nonce: "",
        strings: {
          loading: "Loading...",
          error: "Something went wrong. Please try again.",
          connection_error: "Connection error. Please try again.",
          video_pause: "Pause",
          video_resume: "Resume",
          video_pause_label: "Pause video",
          video_resume_label: "Resume video",
          play_video: "Play video",
          close_video: "Close video",
        },
      };
      window.__themeUrl = "/landing/";

      if (!document.getElementById("twiggy-landing-bundle")) {
        const script = document.createElement("script");
        script.id = "twiggy-landing-bundle";
        script.src = "/landing/js/app.bundle.js?v=4";
        document.body.appendChild(script);
      }
    }

    const fallbackTimer = window.setTimeout(() => {
      if (!document.querySelector(".block-hero-home")) return;

      const loader = document.getElementById("loader");
      if (loader && getComputedStyle(loader).display !== "none") {
        loader.style.transition = "opacity 0.5s ease";
        loader.style.opacity = "0";
        window.setTimeout(() => {
          loader.style.display = "none";
        }, 550);
        document.querySelectorAll<HTMLElement>(".loader-p").forEach((p) => {
          p.style.display = "none";
        });
      }

      const header = document.getElementById("header");
      if (header && parseFloat(getComputedStyle(header).opacity) < 0.9) {
        header.style.opacity = "1";
        header.style.visibility = "visible";
        document
          .querySelectorAll<HTMLElement>(
            ".header__desktop .content, .header__desktop .header__logo, .header__mobile .header__logo, .header__burger",
          )
          .forEach((el) => {
            el.style.transform = "none";
          });
      }

      const desc = document.querySelector<HTMLElement>(".slider-description");
      if (desc && parseFloat(getComputedStyle(desc).opacity) < 0.9) {
        document
          .querySelectorAll<HTMLElement>(".slider-description, .slider-percentage, .slider-loading, .slider-commands")
          .forEach((el) => {
            el.style.opacity = "1";
            el.style.visibility = "visible";
            el.style.transform = "none";
          });
      }

      try {
        sessionStorage.setItem("heroLoaderSeen", "1");
      } catch {}
    }, 6000);

    return () => {
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  return null;
}
