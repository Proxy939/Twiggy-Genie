import type { Metadata } from "next";
import { BackendStatus } from "@/components/landing/backend-status";
import { Fragment } from "react";

export const metadata: Metadata = {
  title: { absolute: "Twiggy Genie | Order Food Faster with AI" },
  alternates: { canonical: "/" },
  description:
    "Order food by chatting with Genie or browsing open restaurants in your city. Filtered for your diet and allergies with live order tracking.",
};

const HERO_SLIDES = [
  {
    vimeoId: "1185915989",
    title: "Twiggy Genie — Chat to Order Showcase",
    thumb: "/food/thali.jpg",
    thumbAlt: "Fresh Indian thali spread on Twiggy Genie",
    placeholder: "/food/thali.jpg",
    placeholderAlt: "Fresh Indian thali spread on Twiggy Genie",
    headingHtml: "Order <span>Smarter:</span> tell Genie what you're <span>craving.</span>",
    ctaLabel: "Ask Genie now",
    ctaHref: "/genie",
  },
  {
    vimeoId: "1185916039",
    title: "Twiggy Genie — Open Kitchens Showcase",
    thumb: "/food/chicken-biryani.jpg",
    thumbAlt: "Aromatic biryani from open kitchens near you",
    placeholder: "/food/chicken-biryani.jpg",
    placeholderAlt: "Aromatic biryani from open kitchens near you",
    headingHtml: "Fresh <span>Menus:</span> browse open kitchens in <span>your city.</span>",
    ctaLabel: "Browse restaurants",
    ctaHref: "/restaurants",
  },
  {
    vimeoId: "1185915975",
    title: "Twiggy Genie — Diet and Allergy Safe Showcase",
    thumb: "/food/dosa.jpg",
    thumbAlt: "Crispy golden dosa checked for your diet and allergies",
    placeholder: "/food/dosa.jpg",
    placeholderAlt: "Crispy golden dosa checked for your diet and allergies",
    headingHtml: "Safe <span>Every Bite:</span> filtered for diet and <span>allergies.</span>",
    ctaLabel: "Create your profile",
    ctaHref: "/signup",
  },
  {
    vimeoId: "1185916004",
    title: "Twiggy Genie — Fast Delivery Showcase",
    thumb: "/food/pav-bhaji-wide.jpg",
    thumbAlt: "Hot buttered pav bhaji delivered fast",
    placeholder: "/food/pav-bhaji-wide.jpg",
    placeholderAlt: "Hot buttered pav bhaji delivered fast",
    headingHtml: "Fast <span>Delivery:</span> top-rated meals under <span>30 minutes.</span>",
    ctaLabel: "Explore fast picks",
    ctaHref: "/restaurants?max_eta_minutes=30",
  },
] as const;

const HIGHLIGHT_ITEMS = [
  {
    pack: "/food/chicken-biryani.jpg",
    packAlt: "Fragrant Hyderabadi chicken biryani",
    item: "/food/butter-chicken.jpg",
    itemAlt: "Creamy butter chicken curry",
  },
  {
    pack: "/food/dosa.jpg",
    packAlt: "Crispy South Indian masala dosa",
    item: "/food/idli.jpg",
    itemAlt: "Steamed idli with chutney and sambar",
  },
  {
    pack: "/food/thali.jpg",
    packAlt: "Complete vegetarian Indian thali",
    item: "/food/paneer-curry.jpg",
    itemAlt: "Rich spiced paneer curry",
  },
  {
    pack: "/food/gulab-jamun.jpg",
    packAlt: "Warm syrup-soaked gulab jamun",
    item: "/food/brownie.jpg",
    itemAlt: "Fudgy dark chocolate brownie",
  },
] as const;

const CATEGORY_STRIPES = [
  {
    href: "/restaurants?cuisine=Desserts",
    ariaLabel: "Explore desserts on Twiggy Genie",
    name: "Desserts",
    overlayText: "Explore desserts",
    reverse: false,
    overlayImages: ["/food/gulab-jamun.jpg", "/food/brownie.jpg"],
    pairs: [
      { pack: "/food/gulab-jamun.jpg", item: "/food/brownie.jpg" },
      { pack: "/food/custard.jpg", item: "/food/chikki.jpg" },
    ],
  },
  {
    href: "/restaurants?max_eta_minutes=30",
    ariaLabel: "Explore fast delivery under 30 minutes",
    name: "Under 30 Min",
    overlayText: "Under 30 minutes",
    reverse: true,
    overlayImages: ["/food/vada-pav.jpg", "/food/kathi-roll.jpg"],
    pairs: [
      { pack: "/food/vada-pav.jpg", item: "/food/kathi-roll.jpg" },
      { pack: "/food/pani-puri.jpg", item: "/food/bhel-puri.jpg" },
    ],
  },
  {
    href: "/restaurants?max_price=300",
    ariaLabel: "Explore dishes under 300 rupees",
    name: "Under ₹300",
    overlayText: "Dishes under ₹300",
    reverse: false,
    overlayImages: ["/food/dosa.jpg", "/food/pav-bhaji.jpg"],
    pairs: [
      { pack: "/food/dosa.jpg", item: "/food/pav-bhaji.jpg" },
      { pack: "/food/chole-bhature.jpg", item: "/food/aloo-paratha.jpg" },
    ],
  },
  {
    href: "/restaurants?veg_only=true",
    ariaLabel: "Explore vegetarian picks",
    name: "Veg Picks",
    overlayText: "Explore veg picks",
    reverse: true,
    overlayImages: ["/food/thali.jpg", "/food/paneer-curry.jpg"],
    pairs: [
      { pack: "/food/thali.jpg", item: "/food/paneer-curry.jpg" },
      { pack: "/food/dal-makhani.jpg", item: "/food/veg-biryani.jpg" },
    ],
  },
  {
    href: "/restaurants?min_rating=4.5",
    ariaLabel: "Explore top rated restaurants",
    name: "Top Rated",
    overlayText: "4.5+ rated kitchens",
    reverse: false,
    overlayImages: ["/food/chicken-biryani.jpg", "/food/butter-chicken.jpg"],
    pairs: [
      { pack: "/food/chicken-biryani.jpg", item: "/food/butter-chicken.jpg" },
      { pack: "/food/hakka-noodles.jpg", item: "/food/rogan-josh.jpg" },
    ],
  },
] as const;

const MARQUEE_REPEATS = Array.from({ length: 16 });

function slideTemplateHtml(headingHtml: string, ctaHref: string, ctaLabel: string) {
  return `<span class="title-highlight">${headingHtml}</span>
<a href="${ctaHref}" target="_self" class="cta primary paragraph-to-link color-white">
  <span class="cta__text font-carter">${ctaLabel}</span>
  <span class="cta__icon">
    <svg class="icon-double-chevrons-right" viewBox="0 0 25 24" aria-hidden="true"><use href="#icon-double-chevrons-right"></use></svg>
  </span>
</a>`;
}

function MarqueeStripe({ id }: { id: string }) {
  return (
    <section id={id} className="block-stripe">
      <div className="block-stripe__track" aria-hidden="true">
        {MARQUEE_REPEATS.map((_, idx) => (
          <div key={idx} className="block-stripe__item">
            <img src="/landing/images/twiggy-logo.svg" alt="" />
            <span className="block-stripe__text font-erica color-white title-m-to-l">Order with Genie</span>
          </div>
        ))}
      </div>
      <p className="sr-only">Order with Genie</p>
    </section>
  );
}

export default function LandingPage() {
  const firstSlide = HERO_SLIDES[0];

  return (
    <>
      <a href="#header" className="skip-link">
        Skip to header
      </a>
      <a href="#main-navigation" className="skip-link">
        Skip to main navigation
      </a>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <a href="#footer" className="skip-link">
        Skip to footer
      </a>

      <header id="header" className="header">
        <div className="header__mobile">
          <div className="header__logo">
            <svg className="illustration-logo-bg 1" viewBox="0 0 269 64" aria-hidden="true">
              <use href="#icon-logo-bg" />
            </svg>
            <a href="/" className="logo">
              <img src="/landing/images/twiggy-logo.svg" alt="Twiggy Genie" />
            </a>
          </div>

          <button
            id="header-burger"
            className="header__burger"
            aria-expanded="false"
            aria-controls="main-menu"
            data-open-text="Open menu"
            data-close-text="Close menu"
            aria-label="Open menu"
          >
            <svg className="icon-hamburger header__burger__open" viewBox="0 0 24 24" aria-hidden="true">
              <use href="#icon-hamburger" />
            </svg>
            <svg className="icon-close header__burger__close" viewBox="0 0 24 24" aria-hidden="true">
              <use href="#icon-close" />
            </svg>
          </button>

          <div id="main-menu" className="header__menu" aria-hidden="true">
            <nav id="main-navigation" className="menu-container" role="navigation" aria-label="Main navigation">
              <ul id="menu-main-mobile" className="menu" role="menubar">
                <li className="menu-item" role="none">
                  <a href="/restaurants" className="menu-item__head__link" role="menuitem">
                    Restaurants
                  </a>
                </li>
                <li className="menu-item" role="none">
                  <a href="/genie" className="menu-item__head__link" role="menuitem">
                    Ask Genie
                  </a>
                </li>
                <li className="menu-item" role="none">
                  <a href="/login" className="menu-item__head__link" role="menuitem" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                    Sign In
                    <BackendStatus />
                  </a>
                </li>
                <li className="menu-item" role="none">
                  <a href="/signup" className="menu-item__head__link" role="menuitem">
                    Get Started
                  </a>
                </li>
              </ul>
            </nav>
          </div>
        </div>

        <div className="header__desktop">
          <div className="content">
            <nav id="main-navigation" className="menu-container" role="navigation" aria-label="Main navigation">
              <ul className="menu" role="menubar">
                <li className="menu-item" role="none">
                  <a href="/restaurants" className="menu-item__head__link" role="menuitem">
                    Restaurants
                  </a>
                </li>
                <li className="menu-item" role="none">
                  <a href="/genie" className="menu-item__head__link" role="menuitem">
                    Ask Genie
                  </a>
                </li>
              </ul>
            </nav>

            <div className="header__logo">
              <svg className="illustration-logo-bg 1" viewBox="0 0 269 64" aria-hidden="true">
                <use href="#icon-logo-bg" />
              </svg>
              <a href="/" className="logo">
                <img src="/landing/images/twiggy-logo.svg" alt="Twiggy Genie" />
              </a>
            </div>

            <nav id="main-navigation" className="menu-container" role="navigation" aria-label="Account navigation">
              <ul className="menu" role="menubar">
                <li className="menu-item" role="none">
                  <a href="/login" className="menu-item__head__link" role="menuitem" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                    Sign In
                    <BackendStatus />
                  </a>
                </li>
                <li className="menu-item" role="none">
                  <a href="/signup" className="menu-item__head__link" role="menuitem">
                    Get Started
                  </a>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      </header>

      <main id="main-content" className="home s-page" aria-label="Main content">
        <h1 className="sr-only">Twiggy Genie — AI-Powered Food Ordering</h1>

        <section id="block-hero-home-1" className="block-hero-home">
          <div id="loader">
            <p className="loader-p font-erica">
              3 <br />
              Are
            </p>
            <p className="loader-p font-erica">
              2 <br />
              You
            </p>
            <p className="loader-p font-erica">
              1 <br />
              Hungry?
            </p>
          </div>

          <div className="swiper mySwiper swiper-initialized swiper-horizontal swiper-backface-hidden">
            <div className="swiper-wrapper">
              {HERO_SLIDES.map((slide, index) => (
                <div
                  key={slide.vimeoId}
                  className={`swiper-slide${index === 0 ? " swiper-slide-active" : index === 1 ? " swiper-slide-next" : ""}`}
                >
                  <div className="home-slider-video" data-id={slide.vimeoId} data-vimeo-initialized="true">
                    <iframe
                      src={`https://player.vimeo.com/video/${slide.vimeoId}?muted=1&dnt=1&loop=0&background=1&app_id=122963`}
                      width={426}
                      height={240}
                      frameBorder="0"
                      allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      title={slide.title}
                      data-ready="true"
                    />
                  </div>
                  <img className="slide-thumbnail" src={slide.thumb} alt={slide.thumbAlt} />
                  <img className="slide-placeholder" src={slide.placeholder} alt={slide.placeholderAlt} />
                  <template
                    className="slide-description-template"
                    dangerouslySetInnerHTML={{
                      __html: slideTemplateHtml(slide.headingHtml, slide.ctaHref, slide.ctaLabel),
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="container-slider-info content">
              <div className="slider-description">
                <div className="slider-text">
                  <span
                    className="title-highlight"
                    dangerouslySetInnerHTML={{ __html: firstSlide.headingHtml }}
                  />
                </div>
                <a href={firstSlide.ctaHref} target="_self" className="cta primary paragraph-to-link color-white">
                  <span className="cta__text font-carter">{firstSlide.ctaLabel}</span>
                  <span className="cta__icon">
                    <svg className="icon-double-chevrons-right" viewBox="0 0 25 24" aria-hidden="true">
                      <use href="#icon-double-chevrons-right" />
                    </svg>
                  </span>
                </a>
              </div>
            </div>
          </div>
        </section>

        <MarqueeStripe id="block-stripe-2" />

        <section className="explosion content grid-center block-highlight-products">
          {HIGHLIGHT_ITEMS.map((product) => (
            <div key={product.pack} className="single-product">
              <div className="relative grid-center">
                <img
                  className="product-pack-img"
                  src={product.pack}
                  alt={product.packAlt}
                  style={{ height: "auto", width: 315 }}
                />
                <img className="product-img" src={product.item} alt={product.itemAlt} />
              </div>
            </div>
          ))}
        </section>

        <section id="block-stripes-3" className="block-stripes">
          {CATEGORY_STRIPES.map((stripe) => (
            <a
              key={stripe.name}
              href={stripe.href}
              className={`block-stripes__stripe${stripe.reverse ? " block-stripes__stripe--reverse" : ""}`}
              aria-label={stripe.ariaLabel}
            >
              <div className="block-stripes__track font-erica title-m-to-l" aria-hidden="true">
                {[0, 1].map((dup) =>
                  stripe.pairs.map((pair, idx) => (
                    <Fragment key={`${dup}-${idx}`}>
                      <img src={pair.pack} alt="" className="block-stripes__img block-stripes__img--pack" />
                      <span className="block-stripes__name">{stripe.name}</span>
                      <img src={pair.item} alt="" className="block-stripes__img block-stripes__img--product" />
                      <span className="block-stripes__name">{stripe.name}</span>
                    </Fragment>
                  )),
                )}
              </div>

              <div className="block-stripes__overlay" aria-hidden="true">
                <div className="block-stripes__overlay-images">
                  {stripe.overlayImages.map((src) => (
                    <img key={src} src={src} alt="" className="block-stripes__overlay-img" />
                  ))}
                </div>
                <span className="block-stripes__overlay-text font-erica title-l color-white">{stripe.overlayText}</span>
              </div>
            </a>
          ))}
        </section>

        <section id="block-text-image-4" className="block-text-image">
          <div className="content">
            <div className="block-text-image__text">
              <h2 className="title-highlight block-text-image__title title contextual-to-title-m">
                Meet Genie — Your AI Food Ordering Companion
              </h2>

              <div className="block-text-image__description body-to-paragraph wysiwyg">
                <div className="ewa-rteLine">
                  Tell Twiggy Genie what you feel like eating, your budget, and how fast you want it — by chat or by voice.
                </div>
                <div className="ewa-rteLine">
                  Genie searches open restaurants in your city, filters every menu for your{" "}
                  <strong>diet and allergies</strong>, and fills your cart in seconds.
                </div>
                <div className="ewa-rteLine" />
                <div className="ewa-rteLine">Want full control before checkout?</div>
                <div className="ewa-rteLine">
                  Genie always confirms your cart first, then gives you <strong>live step-by-step order tracking</strong> right
                  to your door.
                </div>
              </div>

              <a href="/genie" target="_self" className="cta primary paragraph-to-link color-white">
                <span className="cta__text font-carter">Chat with Genie</span>
                <span className="cta__icon">
                  <svg className="icon-double-chevrons-right" viewBox="0 0 25 24" aria-hidden="true">
                    <use href="#icon-double-chevrons-right" />
                  </svg>
                </span>
              </a>
            </div>

            <figure className="block-text-image__image o-ratio o-ratio--4:3">
              <img src="/food/thali.jpg" alt="Fresh Indian thali ordered through Twiggy Genie" />
            </figure>
          </div>
        </section>

        <svg className="shape-stripe-orange-lightblue-desktop stripe-orange-lightblue" viewBox="0 0 1920 244" aria-hidden="true">
          <use href="#icon-stripe-orange-lightblue-desktop" />
        </svg>

        <section className="block-video-cta">
          <div className="content">
            <svg className="illustration-cloud block-video-cta__cloud block-video-cta__cloud--1 moving-cloud" viewBox="0 0 122 41" aria-hidden="true">
              <use href="#icon-cloud" />
            </svg>
            <svg className="illustration-cloud block-video-cta__cloud block-video-cta__cloud--2 moving-cloud" viewBox="0 0 122 41" aria-hidden="true">
              <use href="#icon-cloud" />
            </svg>

            <div className="block-video-cta__video">
              <figure className="block-video-cta__video-player o-ratio o-ratio--1:1">
                <video
                  src="/landing/videos/twiggy-tv-showcase.webm"
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="auto"
                  aria-label="Twiggy Genie AI food ordering showcase video"
                />
              </figure>
            </div>

            <div className="block-video-cta__text" style={{ opacity: 1, visibility: "inherit" }}>
              <h2 className="title-highlight title title-s-to-l color-white">
                <span>TWIGGY GENIE</span> ready to <span>order!</span>
              </h2>
              <a href="/restaurants" target="_self" className="cta secondary paragraph-to-link color-white">
                <span className="cta__text font-carter">Start ordering</span>
                <span className="cta__icon">
                  <svg className="icon-double-chevrons-right" viewBox="0 0 25 24" aria-hidden="true">
                    <use href="#icon-double-chevrons-right" />
                  </svg>
                </span>
              </a>
            </div>
          </div>
        </section>

        <MarqueeStripe id="block-stripe-5" />
      </main>

      <footer id="footer" className="footer color-white">
        <div className="content">
          <div className="footer__upper">
            <nav id="secondary-navigation-left" className="menu-container" role="navigation" aria-label="Footer navigation">
              <ul className="menu" role="menubar">
                <li className="menu-item" role="none">
                  <a href="/restaurants" className="menu-item__head__link" role="menuitem">
                    Restaurants
                  </a>
                </li>
                <li className="menu-item" role="none">
                  <a href="/genie" className="menu-item__head__link" role="menuitem">
                    Ask Genie
                  </a>
                </li>
              </ul>
            </nav>

            <div className="socials">
              <a href="/" aria-label="Twiggy Genie home" style={{ width: 156, height: "auto" }}>
                <img src="/landing/images/twiggy-logo.svg" alt="Twiggy Genie" style={{ width: "100%", height: "auto", display: "block" }} />
              </a>
            </div>

            <nav id="secondary-navigation-right" className="menu-container" role="navigation" aria-label="Account links">
              <ul className="menu" role="menubar">
                <li className="menu-item" role="none">
                  <a href="/login" className="menu-item__head__link" role="menuitem">
                    Sign In
                  </a>
                </li>
                <li className="menu-item" role="none">
                  <a href="/signup" className="menu-item__head__link" role="menuitem">
                    Create Account
                  </a>
                </li>
              </ul>
            </nav>
          </div>

          <hr />

          <div className="footer__lower body">
            <div className="footer__legal">
              <div className="footer__legal__text wysiwyg">
                <p>
                  Order food faster with <a href="/genie">Twiggy Genie</a> — AI chat &amp; voice ordering, automatic diet and
                  allergy checks, and live delivery tracking across open kitchens in your city.
                </p>
              </div>

              <nav id="legal-navigation" className="menu-container" role="navigation" aria-label="Quick app links">
                <ul className="menu" role="menubar">
                  <li className="menu-item" role="none">
                    <a href="/home" className="menu-item__head__link" role="menuitem">
                      Discover
                    </a>
                  </li>
                  <li className="menu-item" role="none">
                    <span className="menu-separator" aria-hidden="true">
                      &nbsp;-&nbsp;
                    </span>
                    <a href="/restaurants" className="menu-item__head__link" role="menuitem">
                      Restaurants
                    </a>
                  </li>
                  <li className="menu-item" role="none">
                    <span className="menu-separator" aria-hidden="true">
                      &nbsp;-&nbsp;
                    </span>
                    <a href="/genie" className="menu-item__head__link" role="menuitem">
                      Ask Genie
                    </a>
                  </li>
                  <li className="menu-item" role="none">
                    <span className="menu-separator" aria-hidden="true">
                      &nbsp;-&nbsp;
                    </span>
                    <a href="/profile" className="menu-item__head__link" role="menuitem">
                      Your Profile
                    </a>
                  </li>
                </ul>
              </nav>
            </div>

            <div className="footer__copyright wysiwyg">
              <p>
                &copy; Twiggy Genie. AI-powered food ordering across Bengaluru, Chennai, Delhi, Hyderabad, Mumbai, and Pune.
              </p>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
