// Every title and rich text style of the site, in one place. Change a style here and it changes everywhere.
// in-data-dark: on dark backgrounds. in-data-framed: in Dark Framed sections.
// in-data-article: in long pages like practice areas. in-data-light: in white cards on dark backgrounds.
export const textStyles = {
  /** The page title: Centered and Fade heroes, practice areas, lawyers and Heading 1 in the editor */
  h1: "wrap-break-word font-display text-5xl font-semibold leading-tight text-navy in-data-dark:text-white md:text-7xl in-data-light:text-navy",
  /** The bigger title of the Standard hero (About) */
  h1Large:
    "font-display text-[45px] font-semibold leading-[54px] tracking-[-0.675px] text-navy in-data-dark:text-white md:text-[90px] md:leading-[99px] md:tracking-[-1.13px]",
  /** The uppercase title of the Feature hero (Home) */
  h1Feature:
    "font-body text-[45px] font-bold uppercase leading-[54px] tracking-[-0.675px] text-navy in-data-dark:text-white md:tracking-[-1.35px] desktop:text-[90px] desktop:leading-[99px]",
  h2: "scroll-mt-7.5 font-body text-4xl font-semibold leading-tight text-navy in-data-dark:text-white md:text-6xl in-data-framed:mb-5 in-data-framed:font-display in-data-framed:text-3xl md:in-data-framed:text-5xl in-data-article:mb-0 in-data-article:mt-5 in-data-article:font-display in-data-article:text-3xl in-data-article:leading-none md:in-data-article:mt-7.5 md:in-data-article:text-5xl md:in-data-article:leading-tight in-data-light:text-navy",
  h3: "font-display text-2xl font-medium leading-snug text-indigo-900 in-data-dark:text-white md:text-3xl in-data-article:mb-0 in-data-article:mt-5 in-data-article:font-body in-data-article:text-navy md:in-data-article:mt-7.5 md:in-data-article:text-4xl in-data-light:text-navy",
  h4: "font-body text-xl font-bold text-indigo-900 in-data-dark:text-white in-data-light:text-navy",
  eyebrow: "font-body text-xl font-normal tracking-widest text-royal in-data-dark:text-blue-400",
  paragraph:
    "font-body text-lg leading-relaxed text-navy in-data-dark:text-white in-data-article:text-base in-data-article:leading-7.5 md:in-data-article:text-lg md:in-data-article:leading-7.5 in-data-light:text-navy",
  blockquote:
    "border-l-4 border-blue-500 pl-5 font-display text-2xl italic leading-snug text-indigo-900 in-data-dark:text-white in-data-light:text-navy",
  list: "space-y-2 pl-6 font-body text-lg leading-relaxed text-navy marker:text-blue-500 in-data-dark:text-white in-data-dark:marker:text-blue-300 in-data-article:space-y-2.5 in-data-article:text-base in-data-article:leading-7.5 in-data-article:marker:text-royal md:in-data-article:text-lg md:in-data-article:leading-7.5 in-data-light:text-navy in-data-light:marker:text-royal",
  link: "font-semibold text-blue-600 underline underline-offset-4 transition-colors hover:text-indigo-900 in-data-dark:text-blue-300 in-data-dark:hover:text-white in-data-framed:font-normal in-data-framed:text-white in-data-framed:hover:text-accent in-data-article:font-normal in-data-article:text-royal in-data-article:hover:text-accent in-data-light:text-royal in-data-light:hover:text-accent",
  highlight: "text-royal in-data-dark:text-accent",
  /** Added to the intro of a dark hero: white links in the text, but not in buttons and other widgets */
  heroIntro:
    "*:data-text:[&_:is(p,li)_a]:font-normal *:data-text:[&_:is(p,li)_a]:text-white *:data-text:[&_:is(p,li)_a:hover]:text-accent",
  /** Added to centered text: keeps bullets next to their text */
  centeredLists: "*:data-text:[&>ul]:mx-auto *:data-text:[&>ul]:w-fit *:data-text:[&>ul]:text-left",
};
