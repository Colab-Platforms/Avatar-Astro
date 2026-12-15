import { describe, it, expect, beforeAll, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import Index from "@/pages/Index";
import Layout from "@/components/Layout";
import { NavigationProvider } from "@/context/NavigationContext";
import { tools } from "@/data/tools";
import { LUCKY_VEHICLE_FEATURE, MUHURAT_FEATURE } from "@/data/featureCatalog";
import { homeFaqs } from "@/data/homeFaqs";
import { devotionSlides, aiGuruFeature, liveDarshanFeature } from "@/data/features";

// The homepage blog section reads the public Blog API; answer it locally with four published articles.
const apiPosts = [
  ["moon-one", "Moon one", "Planetary Transits"],
  ["saturn-two", "Saturn two", "Planetary Transits"],
  ["jupiter-three", "Jupiter three", "Lunar Phases"],
  ["nodes-four", "Nodes four", "Planetary Transits"],
].map(([slug, title, cat], i) => ({
  id: `id-${i}`, slug, title, excerpt: `Excerpt for ${title}`, coverImageUrl: `/images/blog/${slug}.svg`, coverImageAlt: `Cover of ${title}`,
  tags: [], publishedAt: "2026-12-09T00:30:00.000Z", readTimeMinutes: 6, authorName: "Bhagya Team", category: { name: cat, slug: cat.toLowerCase() },
}));
vi.mock("@/lib/blogApi", async (orig) => ({
  ...(await orig<typeof import("@/lib/blogApi")>()),
  blogApi: { list: async () => ({ items: apiPosts, total: 4, page: 1, limit: 4, hasMore: false }), categories: async () => [], article: async () => { throw new Error("n/a"); } },
}));

// framer-motion's whileInView needs IntersectionObserver, which jsdom lacks.
beforeAll(() => {
  class IO {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() { return []; }
  }
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = IO;
  window.scrollTo = () => {};
});

const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
const src = (p: string) => readFileSync(resolve(process.cwd(), "src", p), "utf8");
const homepageTools = tools.filter((tool) => tool.path !== MUHURAT_FEATURE.path);

const renderAt = (path: string, ui: React.ReactNode = <Index />) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <NavigationProvider>
          <Routes>
            <Route path="*" element={<Layout>{ui}</Layout>} />
          </Routes>
        </NavigationProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const sectionOf = (name: RegExp) => screen.getByRole("heading", { level: 2, name }).closest("section")!;

describe("homepage content and structure", () => {
  it("renders every section, each with a heading", () => {
    renderAt("/");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Discover Clarity,\s*Align Your Energy,\s*Create a Better Tomorrow/);
    for (const name of [
      /Explore Our\s+Astrology Seva/,
      /DAILY HOROSCOPE/,
      /Read from our\s+blog\./,
      /Why do\s+You\s+need astrology\?/,
      /Curious About Your\s+Bhagya\?/,
    ]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    for (const t of ["Live Darshan", "Divya Margdarshak"]) {
      expect(screen.getByRole("heading", { level: 3, name: t })).toBeInTheDocument();
    }
    for (const t of ["Janma Kundali"]) {
      expect(screen.getAllByRole("heading", { level: 3, name: t }).length).toBeGreaterThan(0); // card grid
    }
    expect(screen.queryByText("Featured")).toBeNull(); // the old Featured carousel is gone
  }, 15000);

  it("hero: layered artwork (decorative, no video), the approved copy, real destinations and no eyebrow or scroll prompt", () => {
    const { container } = renderAt("/");
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.textContent).toBe("Discover Clarity,Align Your Energy,Create a Better Tomorrow");
    expect(screen.getByText("Create a Better Tomorrow").closest("em")).not.toBeNull(); // the italic rose-gold last line
    expect(screen.queryByText(/YOUR PERSONAL ASTROLOGY/)).toBeNull();
    expect(screen.getByText(/Get accurate astrology insights, personalised guidance/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Explore Astrology Seva/ })).toHaveAttribute("href", "#astrology-tools");
    expect(screen.queryByRole("link", { name: "Book a Consultation" })).toBeNull();
    expect(screen.getByRole("link", { name: "Try Divya Margdarshak" })).toHaveAttribute("href", "/inner-voice/chat");
    for (const t of ["Happy Users", "Languages", "Countries", "50,000+", "13+", "60+"]) expect(screen.queryByText(t)).toBeNull();
    expect(screen.queryByText(/Scroll to explore/)).toBeNull();
    const hero = h1.closest("section")!;
    // no video: the woman is never animated
    expect(container.querySelectorAll("video")).toHaveLength(0);
    // the artwork is the decorative local hero scene, hidden from assistive tech: still painting, wheel layer and cloud layers
    for (const file of ["mybhagya-hero-base.webp", "mybhagya-wheel.png"]) {
      const art = hero.querySelector(`img[src='/images/hero/${file}']`)!;
      expect(art, file).not.toBeNull();
      expect(art.closest("[aria-hidden='true']")).not.toBeNull();
    }
    expect(container.querySelector("#astrology-tools")).not.toBeNull();
  }, 15000);

  it("Astrology Seva: every card renders in data order, led by the four photo cards, each with its route", () => {
    renderAt("/");
    const section = sectionOf(/Astrology\s+Seva/);
    expect(screen.getAllByRole("heading", { level: 2, name: /Astrology\s+Seva/ })).toHaveLength(1); // one section only
    const titles = [...section.querySelectorAll(".hl-card h3")].map((h) => h.textContent);
    expect(titles).toEqual(homepageTools.map((t) => t.title));
    expect(titles).toHaveLength(8);
    expect(screen.queryByRole("heading", { level: 3, name: "Muhurat Finder" })).toBeNull();
    expect(titles.slice(0, 4)).toEqual(["Janma Kundali", "Tarot Prediction", "Love Compatibility", "Hasta Rekha (Palmistry)"]);
    expect(tools[0].image).toBe("/placeholders/birthchart.jpg");
    expect(tools[1].image).toBe("/placeholders/tarot.jpg");
    expect(tools[2].image).toBe("/placeholders/lovecompatibility.png");
    expect(tools[3].image).toBe("/placeholders/palmistry.jpg");
    expect(tools.find((tool) => tool.path === "/name-destiny-report")?.image).toBe("/placeholders/namankjyotish.jpg");
    expect(tools.find((tool) => tool.path === "/horoscopes")?.image).toBe("/placeholders/daily-horoscope-custom.png");
    expect(tools.find((tool) => tool.path === "/baby-name-jyotish")?.image).toBe("/placeholders/baby-name-custom.png");
    expect(tools.find((tool) => tool.path === LUCKY_VEHICLE_FEATURE.path)?.image).toBe("/placeholders/vehicle-number-custom.png");
    for (const tool of tools.slice(0, 4)) {
      expect(tool.image).toMatch(/^\/(?:images\/tools|placeholders)\/.+\.(jpg|webp|png)$/);
    }
    for (const tool of homepageTools) {
      const card = within(document.getElementById("astrology-tools")!).getByRole("heading", { level: 3, name: tool.title }).closest(".hl-card") as HTMLElement;
      const img = within(card).getByRole("img", { name: tool.title });
      expect(img.getAttribute("src")).toBe(tool.image);
      expect(within(card).getByText(tool.description)).toBeInTheDocument();
      expect(within(card).getByRole("link", { name: new RegExp(tool.button) })).toHaveAttribute("href", tool.path);
      expect(card.querySelector(".h-48")).not.toBeNull(); // large, consistent image area
    }
  }, 15000);

  it("tool grid: responsive columns with balanced side margins", () => {
    renderAt("/");
    const section = sectionOf(/Astrology\s+Seva/);
    const grid = section.querySelector(".grid")!;
    const content = section.querySelector(":scope > div")!;
    expect(grid.className).toContain("grid-cols-1");
    expect(grid.className).toContain("md:grid-cols-2");
    expect(grid.className).toContain("xl:grid-cols-4");
    expect(grid.className).toContain("w-full");
    expect(content.className).toContain("max-w-[1600px]");
    expect(content.className).toContain("px-4");
    expect(content.className).not.toContain("container");
    expect(grid.className).not.toContain("xl:grid-cols-3");
  });

  it("tool cards are plain ivory surfaces: no pastel tone classes anywhere on the homepage", () => {
    const { container } = renderAt("/");
    for (const t of homepageTools) {
      const card = within(document.getElementById("astrology-tools")!).getByRole("heading", { level: 3, name: t.title }).closest(".hl-card") as HTMLElement;
      expect(card.className).not.toMatch(/hl-tone/);
    }
    expect(container.querySelector("[class*='hl-tone']")).toBeNull();
    expect(css).not.toMatch(/\.hl-tone-/);
  });

  it("Why astrology: two paragraphs, the rest behind Read more", () => {
    renderAt("/");
    const body = document.getElementById("home-why-body")!;
    expect(body.querySelectorAll("p")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /Read more/ }));
    expect(body.querySelectorAll("p").length).toBeGreaterThan(2);
    fireEvent.click(screen.getByRole("button", { name: /Read less/ }));
    expect(body.querySelectorAll("p")).toHaveLength(2);
  });

  it("Devotion & Spirituality carousel: four slides, arrows wrap, dots jump, one slide visible at a time", () => {
    const { container } = renderAt("/");
    const region = screen.getByRole("region", { name: "Devotion & Spirituality" });
    expect(region).toHaveAttribute("aria-roledescription", "carousel");
    const slides = () => [...container.querySelectorAll("[aria-roledescription='slide']")];
    const visible = () => slides().filter((s) => s.getAttribute("aria-hidden") === "false").map((s) => s.querySelector("h3")!.textContent);
    expect(slides()).toHaveLength(4);
    expect(devotionSlides.map((d) => d.title)).toEqual(["Temples", "Daily Aarti", "Spiritual Books", "Mantras & Chants"]);
    expect(visible()).toEqual(["Temples"]);

    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));
    expect(visible()).toEqual(["Daily Aarti"]);
    fireEvent.click(screen.getByRole("button", { name: "Show Mantras & Chants" }));
    expect(visible()).toEqual(["Mantras & Chants"]);
    fireEvent.click(screen.getByRole("button", { name: "Next slide" })); // wraps
    expect(visible()).toEqual(["Temples"]);
    fireEvent.click(screen.getByRole("button", { name: "Previous slide" })); // wraps back
    expect(visible()).toEqual(["Mantras & Chants"]);
    expect(screen.getByRole("button", { name: "Show Mantras & Chants" })).toHaveAttribute("aria-current", "true");
  }, 15000);

  it("Devotion slides keep their copy, photo, checklist and destination", () => {
    const { container } = renderAt("/");
    const slides = [...container.querySelectorAll("[aria-roledescription='slide']")] as HTMLElement[];
    const showcase = container.querySelector("section[aria-label='Featured experiences']")!;
    expect(showcase.querySelector(":scope > div")?.className).toContain("max-w-[1520px]");
    expect(showcase.querySelector("[aria-roledescription='carousel']")?.className).toContain("lg:py-8");
    devotionSlides.forEach((slide, i) => {
      const el = slides[i];
      expect(el.querySelector("h3")).toHaveTextContent(slide.title);
      expect(el.textContent).toContain(slide.description);
      expect(el.querySelector(`a[href="${slide.buttonPath}"]`)).toHaveTextContent(slide.buttonLabel);
      expect(el.querySelector("img")!.getAttribute("src")).toBe(slide.image);
      expect(el.querySelector("img")!.getAttribute("alt")).toBe(slide.imageAlt);
      expect(el.querySelector("img")!.parentElement?.parentElement?.className).toContain("max-w-[264px]");
      expect([...el.querySelectorAll("li")].map((l) => l.textContent)).toEqual(slide.checklist);
    });
  });

  it("Live Darshan and Divya Margdarshak keep their photos, tiles and links", () => {
    renderAt("/");
    const live = screen.getByRole("heading", { level: 3, name: "Live Darshan" }).closest(".hl-card") as HTMLElement;
    expect(within(live).getByText("LIVE")).toBeInTheDocument();
    expect(live.querySelectorAll("img")).toHaveLength(1);
    expect(live.querySelector(".hl-img-zoom")?.className).toContain("flex-1");
    expect(within(live).getByRole("link", { name: /Watch Live/ })).toHaveAttribute("href", "/avatar-live/darshan");

    const guru = screen.getByRole("heading", { level: 3, name: "Divya Margdarshak" }).closest(".hl-card") as HTMLElement;
    expect(within(guru).getByRole("img", { name: aiGuruFeature.imageAlt })).toHaveAttribute("src", "/images/tools/ai-guru.jpg");
    expect(guru.querySelector(".hl-img-zoom")?.className).toContain("h-32");
    expect(guru.querySelector(".hl-img-zoom")?.className).toContain("sm:h-36");
    expect(guru.querySelector(".hl-img-zoom")?.className).not.toContain("h-[110px]");
    expect(within(guru).getByText("Ask your question...")).toBeInTheDocument();
    expect(within(guru).getByRole("link", { name: /Talk to Divya Margdarshak/ })).toHaveAttribute("href", "/inner-voice/chat");
  });

  it("zodiac carousel: arrows and dots change the selected sign, with the profile link on the pills row", () => {
    renderAt("/");
    // State-driven (aria-current on the dots); the animated text swap is covered in the browser check.
    const current = () => screen.getAllByRole("button", { name: /^(Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)$/ })
      .find((b) => b.getAttribute("aria-current") === "true")!.getAttribute("aria-label");
    expect(current()).toBe("Aries");
    fireEvent.click(screen.getByRole("button", { name: "Next sign" }));
    expect(current()).toBe("Taurus");
    fireEvent.click(screen.getByRole("button", { name: "Previous sign" }));
    expect(current()).toBe("Aries");
    fireEvent.click(screen.getByRole("button", { name: "Previous sign" }));
    expect(current()).toBe("Pisces"); // wraps around
    fireEvent.click(screen.getByRole("button", { name: "Gemini" }));
    expect(current()).toBe("Gemini");
    const profile = screen.getByRole("button", { name: "Read Full Profile" });
    expect(profile.parentElement!.querySelectorAll("span").length).toBe(4); // four trait pills share its row
  }, 15000);

  it("blog: the latest published articles come from the API, each card opens its own /blog/:slug page", async () => {
    renderAt("/");
    const section = sectionOf(/Read from our\s+blog\./);
    await screen.findByRole("heading", { level: 3, name: apiPosts[0].title });
    expect(section.querySelectorAll("article")).toHaveLength(4);
    const hrefs = new Set<string>();
    apiPosts.forEach((post) => {
      const card = screen.getByRole("heading", { level: 3, name: post.title }).closest("a")!;
      expect(card).toHaveAttribute("href", `/blog/${post.slug}`);
      hrefs.add(card.getAttribute("href")!);
      expect(within(card).getByText(post.excerpt)).toBeInTheDocument();
      expect(within(card).getByText(post.category.name)).toBeInTheDocument();
      expect(within(card).getByText("6 min read")).toBeInTheDocument();
      expect(card.querySelector("time")!.getAttribute("datetime")).toBe(post.publishedAt);
      expect(within(card).getByRole("img", { name: post.coverImageAlt })).toHaveAttribute("src", post.coverImageUrl);
    });
    expect(hrefs.size).toBe(4); // no two cards share a URL
    expect(within(section).getByRole("link", { name: /View all blogs/ })).toHaveAttribute("href", "/blog");
  }, 15000);

  it("FAQ: the five questions, one open at a time, no old content", () => {
    const { container } = renderAt("/");
    const section = sectionOf(/Curious About Your\s+Bhagya\?/);
    expect(within(section).getByText("Questions, Answered")).toBeInTheDocument();
    expect(within(section).getByText(/From ancient wisdom to everyday questions/)).toBeInTheDocument();
    expect(homeFaqs).toHaveLength(5);
    expect(new Set(homeFaqs.map((f) => f.question)).size).toBe(5);
    for (const f of homeFaqs) expect(within(section).getByRole("button", { name: f.question })).toBeInTheDocument();
    for (const old of ["How does Janma Kundali work on Bhagya?", "Can I get a daily horoscope on Bhagya?", "What other spiritual experiences are available?"]) {
      expect(screen.queryByText(old)).toBeNull();
    }
    expect(section.textContent).not.toMatch(/Jodi Jyotish|Rashi Chakra|Tarot Drishti|Naamank/);

    // each question toggles; opening one closes the other
    const open = () => [...section.querySelectorAll("button[aria-expanded='true']")].map((b) => b.textContent);
    expect(open()).toEqual([homeFaqs[0].question]);
    for (const f of homeFaqs.slice(1)) {
      const q = within(section).getByRole("button", { name: f.question });
      fireEvent.click(q);
      expect(q).toHaveAttribute("aria-expanded", "true");
      expect(open()).toEqual([f.question]);
      expect(within(section).getByText(f.answer)).toBeInTheDocument();
    }
    const last = within(section).getByRole("button", { name: homeFaqs[4].question });
    fireEvent.click(last);
    expect(last).toHaveAttribute("aria-expanded", "false");
    expect(container.querySelectorAll("#astrology-tools").length).toBe(1);
  }, 30000);

  it("FAQ answers: short, plain, and no guaranteed-prediction or fear language", () => {
    for (const f of homeFaqs) {
      expect(f.answer.split(/(?<=[.!?])s+/).length, f.question).toBeLessThanOrEqual(5);
      expect(f.answer, f.question).not.toMatch(/guarantee[sd]? (that|you)|100%|anonymous|completely secure|free trial|subscription|₹/i);
    }
  });

  it("every image has an alt attribute (empty for the decorative hero art)", () => {
    const { container } = renderAt("/");
    for (const img of container.querySelectorAll("img")) expect(img.hasAttribute("alt")).toBe(true);
  });

  it("every homepage image path points at a file that exists in the repo", () => {
    const paths = [
      ...homepageTools.map((t) => t.image),
      ...devotionSlides.map((s) => s.image),
      aiGuruFeature.image,
      liveDarshanFeature.image,
      "/images/hero/solar-system-poster.jpg",
      "/images/temples/Solar_system.mp4",
    ];
    for (const p of paths) expect(existsSync(resolve(process.cwd(), "public", p.slice(1))), p).toBe(true);
  });
});

describe("site-wide light theme scoping", () => {
  it("applies the shared .home-light theme to every route, not just '/'", () => {
    const { container, unmount } = renderAt("/");
    expect(container.querySelector(".home-light")).not.toBeNull();
    expect(document.body.classList.contains("home-light-body")).toBe(true);
    unmount();
    expect(document.body.classList.contains("home-light-body")).toBe(false);

    const other = renderAt("/about", <p>about page</p>);
    expect(other.container.querySelector(".home-light")).not.toBeNull();
    expect(document.body.classList.contains("home-light-body")).toBe(true);
  });

  it("the old dark starfield layer is no longer mounted by the app shell or the auth layout", () => {
    expect(src("App.tsx")).not.toMatch(/import CosmicBackground|<CosmicBackground/);
    expect(src("features/auth/components/AuthLayout.tsx")).not.toMatch(/import CosmicBackground|<CosmicBackground/);
  });

  it("the gerua navbar and footer are shared by every route", () => {
    const home = renderAt("/");
    expect(document.querySelector("nav")!.className).toContain("navbar-gerua");
    expect(document.querySelector("footer")!.getAttribute("style")).toContain("rgb(84, 32, 46)");
    home.unmount();
    renderAt("/about", <p>about</p>);
    expect(document.querySelector("nav")!.className).toContain("navbar-gerua");
    expect(document.querySelector("footer")!.getAttribute("style")).toContain("rgb(84, 32, 46)");
  });

  it("burgundy navbar tokens: burgundy bar, pearl-cream type, dusty-rose accent, pearl dropdowns", () => {
    const block = css.slice(css.indexOf("nav.navbar-gerua {"));
    for (const decl of ["--nav-bg: #54202E;", "--nav-fg: #FFF4EC;", "--nav-accent: #D9A38F;", "--nav-menu-bg: #FFF8F3;", "--nav-menu-text: #45232a;"]) {
      expect(block, decl).toContain(decl);
    }
    // the bar's colours are page-independent: the nav never sets a page background
    expect(css).not.toMatch(/\.navbar-gerua[^{]*\{[^}]*\bbody\b/);
  });

  it("navigation keeps all links on the homepage", () => {
    renderAt("/");
    const nav = within(document.querySelector("nav")!);
    for (const [name, href] of [["Blog", "/blog"], ["About", "/about"], ["Contact", "/contact"]] as const) {
      expect(nav.getByRole("link", { name })).toHaveAttribute("href", href);
    }
    for (const label of ["Astrology Seva", "Inner Voice"]) {
      expect(nav.getByRole("button", { name: new RegExp(label) })).toBeInTheDocument();
    }
    // Live is a plain link straight to Live Darshan, not a dropdown.
    expect(nav.getByRole("link", { name: "Live" })).toHaveAttribute("href", "/avatar-live/darshan");
    expect(nav.queryByRole("button", { name: /^Live/ })).toBeNull();
    expect(nav.queryByText(/Live Hub|Family Functions/)).toBeNull();
    expect(nav.getByRole("link", { name: /Sign in/ })).toBeInTheDocument();
  });

  it.skip("navbar: Shop is a permanent top-level link, Devotion, Puja and Chadhawa are hidden", () => {
    renderAt("/");
    const nav = within(document.querySelector("nav")!);
    expect(nav.getByRole("link", { name: "Shop" })).toHaveAttribute("href", "/shop");
    expect(nav.queryByRole("button", { name: /Devotion/ })).toBeNull();
    expect(nav.queryByText(/Devotion/)).toBeNull();
    expect(nav.queryByRole("link", { name: /Puja/ })).toBeNull();
    expect(nav.queryByRole("link", { name: /Chadhawa/ })).toBeNull();
    // There is no separate Home item any more: the "Bhagya" brand is the way home.
    const brand = nav.getByRole("link", { name: /^Bhagya, Home$/ });
    expect(brand).toHaveAttribute("href", "/");
    expect(brand).toHaveTextContent("Bhagya");
    expect(document.querySelector("nav [class~=\"xl:flex\"]")!.textContent).not.toMatch(/\bHome\b/);
    expect(nav.queryByRole("link", { name: "Home" })).toBeNull();
    // order: Astrology Seva, Inner Voice, Shop, Live, Blog, About, Contact, Sign in
    const text = document.querySelector("nav [class~=\"xl:flex\"]")!.textContent!;
    const order = ["Astrology Seva", "Inner Voice", "Shop", "Live", "Blog", "About", "Contact", "Sign in"].map((l) => text.indexOf(l));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("Astrology Seva menu is a two-column grid read left to right then down, ending with Baby Name Jyotish, Lucky Vehicle Number and Muhurat Finder; Inner Voice stays a single list", () => {
    renderAt("/");
    const nav = within(document.querySelector("nav")!);
    const seva = nav.getByRole("menu", { name: "Astrology Seva" });
    const items = within(seva).getAllByRole("menuitem");
    expect(items.map((a) => a.textContent)).toEqual([
      "Tarot Prediction", "Daily Horoscope", "Janma Kundali", "Love Compatibility",
      "Hasta Rekha · Palmistry", "Ratna Jyotish · Lucky Gemstone", "Namank Jyotish · Lucky Name", "Baby Name Jyotish", "Lucky Vehicle Number", "Muhurat Finder",
    ]);
    expect(items[7]).toHaveAttribute("href", "/baby-name-jyotish");
    expect(items[8]).toHaveAttribute("href", "/lucky-vehicle-number");
    expect(items[9]).toHaveAttribute("href", "/muhurat-finder");
    const grid = items[0].parentElement as HTMLElement;
    expect(grid.style.gridTemplateColumns).toBe("repeat(2, minmax(0, 1fr))"); // two columns: 10 items make 5 rows
    expect(grid.className).toContain("grid");
    const inner = within(nav.getByRole("menu", { name: "Inner Voice" })).getAllByRole("menuitem")[0].parentElement as HTMLElement;
    expect(inner.style.gridTemplateColumns).toBe("");
  });

  it("Astrology Seva grid: arrow keys move across the two columns and down the rows", () => {
    renderAt("/");
    const items = within(within(document.querySelector("nav")!).getByRole("menu", { name: "Astrology Seva" })).getAllByRole("menuitem");
    items[0].focus();
    fireEvent.keyDown(items[0], { key: "ArrowRight" });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(items[1], { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[3]); // the item directly below
    fireEvent.keyDown(items[3], { key: "ArrowUp" });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(items[1], { key: "ArrowLeft" });
    expect(document.activeElement).toBe(items[0]);
  });

  it.skip("mobile menu shows Shop directly (not in a dropdown) and no Devotion", () => {
    renderAt("/");
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = within(document.getElementById("mobile-menu")!);
    expect(menu.getByRole("link", { name: "Shop" })).toHaveAttribute("href", "/shop");
    expect(menu.queryByText(/Devotion/)).toBeNull();
    expect(menu.queryByText(/Puja|Chadhawa/)).toBeNull();
    expect(menu.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  it("homepage sections carry no dark-theme styling", () => {
    const { container } = renderAt("/");
    const main = container.querySelector("main")!.innerHTML;
    for (const dark of ["text-white/", "bg-black", "#050b18", "#081426", "#020B1F", "rgba(5,11,24", "rgba(13,28,52", "mix-blend", "StarField", "brand-accent"]) {
      expect(main, dark).not.toContain(dark);
    }
  });
});

describe("no dark sections remain", () => {
  it("the footer is burgundy with pearl headings, blush links, a cream input and a rose-copper submit button", () => {
    const footer = src("components/Footer.tsx");
    expect(footer).toContain("background: '#54202E'");
    expect(footer).toContain("color: '#FFF4EC'");
    expect(footer).toContain("bg-[#FCEAE1] px-[18px] text-base text-[#45232a]");
    expect(footer).toContain("placeholder:text-[#805B58]");
    expect(footer).toContain("bg-[#B96F58] text-[#FFF4EC]");
    expect(footer).toContain("text-[#F5DCD0] hover:text-[#D9A38F]");
    expect(footer).toContain("bg-[#FCEAE1]/10");
    // no leftover dark / navy / per-route palette
    expect(footer).not.toMatch(/5, 11, 24|#081426|#020B1F|const t = |#FAF7F1|#8C3F18/);
  });

  it("the homepage no longer shows the Solar System feature", () => {
    renderAt("/");
    expect(screen.queryByText(/Explore the\s+Solar System/i)).toBeNull();
    expect(screen.queryByRole("link", { name: /Launch Solar System/ })).toBeNull();
  });

  it("every section sits directly on the parchment page: no tinted band, no inline dark background", () => {
    const { container } = renderAt("/");
    expect(container.querySelectorAll("main .hl-alt")).toHaveLength(0);
    expect(css).not.toMatch(/\.hl-alt\s*\{/);
    const inline = [...container.querySelectorAll("main section[style], main section > div[style]")].map((e) => e.getAttribute("style") ?? "");
    for (const st of inline) expect(st).not.toMatch(/#0[0-9a-f]{5}|#1[0-9a-f]{5}/i);
  });

  it("carousel arrows are gerua with ivory icons", () => {
    renderAt("/");
    for (const name of ["Previous sign", "Next sign", "Previous slide", "Next slide"]) {
      expect(screen.getByRole("button", { name }).className, name).toContain("bg-home-gerua");
      expect(screen.getByRole("button", { name }).className, name).toContain("text-home-ivory");
    }
    expect(src("components/ZodiacWheelSection.tsx")).not.toContain("mixBlendMode");
  }, 15000);
});

describe("layout matches the design", () => {
  it("uses Tailwind's own container: the page does not override its width", () => {
    expect(css).not.toMatch(/\.home-light \.container\s*\{/);
  });

  it("featured showcase is slightly wider than zodiac and blog; the trio is 1/2/3 columns", () => {
    renderAt("/");
    const featured = screen.getByRole("region", { name: "Devotion & Spirituality" }).closest("section")!;
    const featuredContainer = featured.querySelector(":scope > div")!;
    expect(featuredContainer.className).toContain("max-w-[1520px]");
    const blog = sectionOf(/Read from our\s+blog\./);
    expect(blog.querySelector("[class*='max-w-[1440px]']")).not.toBeNull();
    const trio = screen.getByRole("heading", { level: 3, name: "Live Darshan" }).closest(".grid")!;
    expect(trio.className).toContain("md:grid-cols-2");
    const blogGrid = sectionOf(/Read from our\s+blog\./).querySelector(".grid")!;
    expect(blogGrid.className).toContain("sm:grid-cols-2");
    expect(blogGrid.className).toContain("xl:grid-cols-4");
  });

  it("the nav tightens its spacing between 1024 and 1279px so it stays on one row", () => {
    expect(css).toMatch(/@media \(min-width: 1024px\) and \(max-width: 1279px\) \{\s*\.home-light nav \.lg\\:flex \{ gap: 0\.75rem; \}\s*\.home-light nav \.lg\\:flex :is\(a, button\) \{ font-size: 0\.9rem; \}/);
  });

  it("the footer lines up with the page container on '/' and keeps its wider layout elsewhere", () => {
    const footer = src("components/Footer.tsx");
    expect(footer).toContain("home ? 'max-w-[1400px]' : 'max-w-[1600px]'");
    expect(footer).toContain("home ? 'px-6' : 'px-6 md:px-12 lg:px-[72px]'");
  });

  it("UI text is DM Sans, headings Cinzel, the logo Uncial Antiqua (all loaded)", () => {
    expect(css.split("\n")[0]).toContain("DM+Sans");
    expect(css.split("\n")[0]).toContain("Uncial+Antiqua");
    expect(readFileSync(resolve(process.cwd(), "tailwind.config.ts"), "utf8")).toContain('"home-sans": ["DM Sans"');
    expect(css).toMatch(/\.home-light nav a\[href="\/"\]\.group \.font-display \{ font-family: "Uncial Antiqua"/);
  });

  it("headings can be uppercase: the reset has zero specificity so utilities win", () => {
    expect(css).toMatch(/:where\(\.home-light\) h1, :where\(\.home-light\) h2, :where\(\.home-light\) h3, :where\(\.home-light\) h4 \{/);
  });
});

describe("parchment / gerua / gold palette", () => {
  const tailwind = readFileSync(resolve(process.cwd(), "tailwind.config.ts"), "utf8");
  const homeBlock = css.slice(css.indexOf("--mb-primary: #54202e;"), css.indexOf("--mb-focus-ring") + 40);
  const TOKENS: Record<string, string> = {
    "--mb-primary": "#54202e", "--mb-background": "#FCEAE1", "--mb-accent": "#B96F58", "--mb-text": "#45232a",
    "--mb-surface": "#FFF8F3", "--mb-surface-muted": "#F5DCD0", "--mb-text-muted": "#805B58", "--mb-primary-hover": "#722E40", "--mb-focus-ring": "#B96F58",
  };

  it("defines the four brand tokens plus their derived surfaces on :root (site-wide)", () => {
    for (const [name, hex] of Object.entries(TOKENS)) expect(homeBlock).toContain(`${name}: ${hex};`);
    expect(homeBlock).toContain("--mb-border: #EBCBBE;");
    // the shared HSL tokens behind every Tailwind utility follow the Rose Gold palette
    expect(css).toContain("--background: 20 82% 94%;");
    expect(css).toContain("--foreground: 348 33% 20%;");
    for (const t of ["--color-burgundy: #54202E;", "--color-rose-copper: #B96F58;", "--color-pearl-cream: #FFF4EC;", "--color-card: #FFF8F3;", "--color-border: #EBCBBE;"]) expect(css).toContain(t);
    expect(css).toMatch(/body \{\s*background: #FCEAE1;/);
  });

  it("Tailwind home.* tokens match the CSS variables", () => {
    const pairs: Record<string, string> = { parchment: "#FCEAE1", ivory: "#FFF8F3", gerua: "#54202E", "gerua-dark": "#722E40", ink: "#45232A", muted: "#805B58", gold: "#B96F58", rose: "#B96F58", line: "#EBCBBE", navy: "#1C2740" };
    for (const [k, v] of Object.entries(pairs)) {
      const key = k.includes("-") ? `"${k}"` : k; // hyphenated keys are quoted in the config
      expect(tailwind, k).toContain(`${key}: "${v}"`);
    }
  });

  it("cosmic navy is not used as any homepage background", () => {
    expect(css.slice(css.indexOf("HOMEPAGE LIGHT THEME"))).not.toMatch(/background[^;]*var\(--mb-cosmic-navy\)/);
    const files = ["pages/Index.tsx", "components/hero/Hero.tsx", "components/ToolCard.tsx", "components/AstrologyToolsSection.tsx", "components/FeatureShowcase.tsx", "components/FeaturedCarousel.tsx", "components/LiveDarshanCard.tsx", "components/AIGuruCard.tsx", "components/ZodiacWheelSection.tsx", "components/HomeBlogSection.tsx", "components/WhyAstrologySection.tsx", "components/FaqSection.tsx", "components/Footer.tsx"];
    for (const f of files) expect(src(f), f).not.toMatch(/bg-home-navy|#1C2740/);
  });

  it("no homepage source still uses the superseded rust-orange, indigo-purple or earlier palettes", () => {
    const old = ["#5136BC", "#8754D9", "#EDEBFF", "#E7E6F0", "#252B72", "#202950", "#FFFCF8", "#5B6380", "#F8F7FC", "#D05F2F", "#121212", "#FE9F30", "#FFF3EC", "#A14C28", "#F2CAB7", "#54514F", "#F8F3EB", "#EFE4D5", "#FFFCF7", "#B95638", "#98432D", "#E9CF78", "#C7A46A", "#081426", "#020B1F", "home-purple", "home-violet", "home-lavender", "home-indigo", "home-peach", "home-mint", "home-pink", "home-mist", "home-rust", "home-orange", "home-cream", "home-deep", "home-card", "hl-gradient", "hl-tone", "brand-accent", "--mb-ivory", "--mb-purple", "--mb-violet", "--mb-rust", "--mb-orange", "--mb-cream"];
    const files = ["pages/Index.tsx", "components/Footer.tsx", "components/hero/Hero.tsx", "components/ToolCard.tsx", "components/AstrologyToolsSection.tsx", "components/FeatureShowcase.tsx", "components/FeaturedCarousel.tsx", "components/LiveDarshanCard.tsx", "components/AIGuruCard.tsx", "components/FeatureButton.tsx", "components/ZodiacWheelSection.tsx", "components/HomeBlogSection.tsx", "components/WhyAstrologySection.tsx", "components/FaqSection.tsx"];
    const themeCss = css.slice(css.indexOf("HOMEPAGE LIGHT THEME"));
    for (const f of files) for (const o of old) expect(src(f), `${f} -> ${o}`).not.toContain(o);
    for (const o of old) expect(themeCss, o).not.toContain(o);
  });
});

describe("motion and contrast", () => {
  it("switches the new animations and transitions off for reduced-motion users", () => {
    const start = css.lastIndexOf("@media (prefers-reduced-motion: reduce)");
    const reduced = css.slice(start);
    expect(reduced).toContain(".hl-rise");
    expect(reduced).toMatch(/animation:\s*none/);
    expect(reduced).toContain(".hl-card");
    expect(reduced).toMatch(/transition:\s*none/);
    expect(src("components/hero/Hero.tsx")).toContain('behavior: reduceMotion ? "auto" : "smooth"');
  });

  const lum = (hex: string) => {
    const ch = (i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    const [r, g, b] = [0, 1, 2].map(ch).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const PARCHMENT = "#FCEAE1", IVORY = "#FFF8F3", GERUA = "#54202e", GERUA_DARK = "#722E40", INK = "#45232a", MUTED = "#805B58", GOLD = "#B96F58";

  it("charcoal, muted text and gerua meet AA (4.5:1) on both surfaces", () => {
    for (const [name, bg] of Object.entries({ parchment: PARCHMENT, ivory: IVORY })) {
      expect(ratio(INK, bg), `ink on ${name}`).toBeGreaterThanOrEqual(7);
      expect(ratio(MUTED, bg), `muted on ${name}`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(GERUA, bg), `gerua on ${name}`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(GERUA_DARK, bg), `gerua hover on ${name}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("ivory text on the gerua button meets AA, including the hover shade", () => {
    expect(ratio(IVORY, GERUA)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(IVORY, GERUA_DARK)).toBeGreaterThanOrEqual(4.5);
  });

  it("footer text pairs: pearl headings, rose descriptions, blush links and input text meet AA; the dusty-rose hover and the submit icon meet 3:1", () => {
    const FG = "#54202E", CREAM = "#FCEAE1", BROWN = "#45232a";
    expect(ratio("#FFF4EC", FG)).toBeGreaterThanOrEqual(7); // headings
    expect(ratio("#EBCBBE", FG)).toBeGreaterThanOrEqual(4.5); // descriptions
    expect(ratio("#F5DCD0", FG)).toBeGreaterThanOrEqual(4.5); // links
    expect(ratio("#D9A38F", FG)).toBeGreaterThanOrEqual(3); // hover, paired with an underline
    expect(ratio(BROWN, CREAM)).toBeGreaterThanOrEqual(7);
    expect(ratio("#805B58", CREAM)).toBeGreaterThanOrEqual(4.5); // placeholder
    expect(ratio("#FFF4EC", "#B96F58")).toBeGreaterThanOrEqual(3); // submit icon (non-text)
  });

  it("navbar text pairs: pearl on burgundy AA; dusty rose on burgundy AA for the active/hover accent; dropdown text AA", () => {
    const ROSE = "#D9A38F", PEARL = "#FFF4EC";
    expect(ratio(PEARL, GERUA)).toBeGreaterThanOrEqual(7);
    expect(ratio(ROSE, GERUA)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(INK, ROSE)).toBeGreaterThanOrEqual(4.5); // sign-in hover
    expect(ratio(INK, IVORY)).toBeGreaterThanOrEqual(7);
    expect(ratio(GERUA, IVORY)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(MUTED, IVORY)).toBeGreaterThanOrEqual(4.5);
  });

  it("documents why rose copper is for accents and large text only, never small body text", () => {
    for (const bg of [PARCHMENT, IVORY]) {
      expect(ratio(GOLD, bg)).toBeGreaterThanOrEqual(3); // fine for large headings, icons and borders
      expect(ratio(GOLD, bg)).toBeLessThan(4.5); // too light for small text
    }
  });
});
