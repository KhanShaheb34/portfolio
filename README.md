# Shakirul Hasan Khan - Portfolio

[![Live Demo](https://img.shields.io/badge/demo-live-brightgreen.svg)](https://shakirul.com/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-blue)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue)](https://www.typescriptlang.org/)

My personal site. Every page is a short conversation on the left that becomes notes on the right, the way a meeting agent turns talk into notes. Built with Next.js 16, React 19, TypeScript, and Tailwind CSS 4.

🔗 **Live Demo:** [https://shakirul.com/](https://shakirul.com/)

## ✨ Features

- **Transcript and Notes Layout** - Two columns on desktop, one column (two tabs on the home page) below 760px
- **A Home Page That Plays** - Sentences arrive one at a time and drop lines into the notes; Listen plays a voice-over that the page follows. Audio never starts on its own
- **Nothing Behind Interaction** - With scripts off or reduced motion, every page shows its full text and notes
- **Light and Dark Themes** - Follows the system on a first visit, then remembers the choice
- **Tea Hills Footer** - A canvas painting of about 50,000 dots that grows when the footer scrolls into view
- **MDX Blog** - Write blog posts with MDX for rich, interactive content
- **Type-Safe** - Full TypeScript implementation with strict type checking
- **SEO Optimized** - Built-in sitemap, robots.txt, and structured data
- **Performance First** - Optimized for Core Web Vitals with Vercel Analytics
- **Code Quality** - Enforced with Ultracite (Biome) for formatting and linting
- **Accessibility** - WCAG compliant with semantic HTML and ARIA attributes
- **Modern Stack** - Next.js 16 with App Router, React 19, and Tailwind CSS 4
- **Responsive Design** - Mobile-first approach with adaptive layouts
- **Syntax Highlighting** - Beautiful code blocks with rehype-highlight

## 🛠️ Tech Stack

### Core

- **[Next.js 16](https://nextjs.org/)** - React framework with App Router
- **[React 19](https://reactjs.org/)** - UI library
- **[TypeScript 5](https://www.typescriptlang.org/)** - Type safety
- **[Tailwind CSS 4](https://tailwindcss.com/)** - Utility-first styling

### Content & Data

- **[MDX](https://mdxjs.com/)** - Markdown with JSX support
- **[Mermaid](https://mermaid.js.org/)** - Diagrams in posts
- **[gray-matter](https://github.com/jonschlinkert/gray-matter)** - Parse frontmatter
- **[reading-time](https://github.com/ngryman/reading-time)** - Estimate reading time
- **[rehype-highlight](https://github.com/rehypejs/rehype-highlight)** - Syntax highlighting

### UI & Icons

- **Instrument Sans and JetBrains Mono** - Loaded through `next/font`
- **Canvas** - The footer picture, no dependencies

### Developer Experience

- **[Ultracite](https://github.com/biomejs/biome)** - Fast code formatter and linter
- **[Vercel Analytics](https://vercel.com/analytics)** - Performance monitoring
- **[Playwright](https://playwright.dev/)** - End-to-end tests
- **[Bun](https://bun.sh/)** - Fast package manager and runtime

## 🚀 Getting Started

### Prerequisites

- [Bun](https://bun.sh/) 1.0+ (recommended) or Node.js 20+
- Git

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/KhanShaheb34/portfolio.git
   cd portfolio
   ```

2. **Install dependencies**

   ```bash
   # Using bun (recommended)
   bun install

   # Or using npm
   npm install

   # Or using yarn
   yarn install

   # Or using pnpm
   pnpm install
   ```

3. **Run the development server**

   ```bash
   bun dev

   # Or using npm
   npm run dev

   # Or using yarn/pnpm
   yarn dev
   ```

4. **Open your browser**

   Navigate to [http://localhost:3000](http://localhost:3000)

## 📁 Project Structure

```
.
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── about/             # About page
│   │   ├── posts/             # Blog posts
│   │   │   ├── [slug]/        # Dynamic blog post pages (MDX)
│   │   │   └── page.tsx       # Blog listing
│   │   ├── projects/          # Projects showcase
│   │   │   ├── [slug]/        # Dynamic project pages
│   │   │   └── page.tsx       # Projects listing
│   │   ├── work/              # Work experience
│   │   │   ├── [slug]/        # Dynamic work experience pages
│   │   │   └── page.tsx       # Work listing
│   │   ├── layout.tsx         # Root layout
│   │   ├── page.tsx           # Home page
│   │   ├── globals.css        # Global styles
│   │   ├── manifest.ts        # PWA manifest
│   │   ├── sitemap.ts         # Dynamic sitemap
│   │   ├── robots.ts          # Robots.txt
│   │   └── opengraph-image.tsx # OG image generator
│   │
│   ├── components/            # React components
│   │   ├── home/              # Home conversation: playback, listen mode, notes
│   │   ├── site/              # Header, theme toggle, footer, tea hills
│   │   ├── transcript/        # Shared page pieces: QA, notes panel, ruler, lists
│   │   ├── BlogLayout.tsx     # Article layout (MDX on the left, notes on the right)
│   │   ├── PostShell.tsx      # Shell around an article
│   │   ├── CodeHighlight.tsx  # Code syntax highlighting
│   │   └── Mermaid.tsx        # Mermaid diagrams, themed from the CSS variables
│   │
│   ├── data/                  # JSON data files
│   │   ├── conversation.json  # Home page conversation, notes and timings
│   │   ├── experiences.json   # Work experience data
│   │   ├── portfolio.json     # Personal info, intro, interests
│   │   └── projects.json      # Project showcase data
│   │
│   ├── lib/                   # Utility functions
│   │   ├── blog.ts            # Blog post list, summaries, reading time
│   │   ├── conversation.ts    # What the home page shows at a given moment
│   │   ├── projects.ts        # Project utilities
│   │   ├── experiences.ts     # Work utilities
│   │   ├── tea-hills.ts       # The footer drawing
│   │   └── theme.ts           # Theme storage and events
│   │
│   └── mdx-components.tsx     # Custom MDX components
│
├── public/                    # Static assets
│   ├── audio/                # The home page voice-over
│   └── icons/                # Favicon and app icons
│
├── e2e/                       # Playwright tests
│
├── biome.jsonc               # Biome (Ultracite) configuration
├── next.config.ts            # Next.js configuration
├── tsconfig.json             # TypeScript configuration
└── package.json              # Dependencies and scripts
```

## ⚙️ Configuration

### Personal Information

Update your personal information in the JSON files located in `src/data/`:

- **`portfolio.json`** - Intro, social links, interests, academic info, hobbies
- **`projects.json`** - Project showcase with descriptions, tech stack, and links
- **`experiences.json`** - Work experience with responsibilities and achievements
- **`conversation.json`** - The home page: questions, answers split into sentences, highlighted phrases, notes, and the timings for silent playback and for the voice-over

Projects and roles take two optional fields: `highlight` (a phrase from `description` to mark in peach) and `pending` (unticked lines under "What happened").

### Blog Posts

Each post is a folder in `src/app/posts/<slug>/` with a `page.mdx` and a `layout.tsx` that wraps it in `PostShell`. Copy an existing post to start. The post's title, date and the optional notes ("The short version", "The analogy") live in `src/lib/blog.ts`; a post without them simply hides those blocks.

### Styling

Colours are CSS variables in `src/app/globals.css`, switched by a `dark` class on `<html>`:

```css
:root {
  --bg: #fbfbfa; /* page */
  --ink: #1b1b1f; /* text */
  --muted: #62646b; /* questions, labels */
  --panel: #f1f0ec; /* notes panel */
  --acc: #ee8155; /* link underline, playhead, sun */
  --hl: #ffd9c4; /* highlight behind a phrase */
}

.dark {
  --bg: #161514;
  --ink: #eceae6;
  /* ... */
}
```

### Environment Variables

Create a `.env.local` file for environment-specific configuration:

```bash
# Add any API keys or environment-specific variables here
# Example:
# NEXT_PUBLIC_ANALYTICS_ID=your_analytics_id
```

## 🧪 Development

### Available Scripts

```bash
# Start development server (with Turbopack)
bun dev

# Build for production
bun run build

# Start production server
bun start

# Run linter
bun run lint

# Unit tests
bun test src

# End-to-end tests (builds and serves the site on port 3001)
bun run test:e2e

# Format and fix code with Ultracite
bunx ultracite format

# Check for issues without fixing
bunx ultracite lint
```

### Code Quality

This project uses [Ultracite](https://github.com/KhanShaheb34/ultracite) (powered by Biome) for code formatting and linting. It enforces:

- Strict type safety
- Accessibility standards (WCAG compliance)
- React and TypeScript best practices
- Consistent code style

### Adding New Pages

1. Create a new directory in `src/app/`
2. Add a `page.tsx` file
3. Export your page component

```tsx
// src/app/contact/page.tsx
export default function ContactPage() {
  return (
    <main>
      <h1>Contact Me</h1>
    </main>
  );
}
```

## 📦 Build & Deployment

### Build for Production

```bash
bun run build
```

This creates an optimized production build in the `.next` directory.

### Deploy to Vercel (Recommended)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/KhanShaheb34/portfolio)

1. Push your code to GitHub
2. Import your repository to [Vercel](https://vercel.com)
3. Configure environment variables (if needed)
4. Deploy!

### Deploy to Other Platforms

This is a standard Next.js application and can be deployed to:

- **Netlify** - Use the `next export` or Next.js Runtime
- **AWS Amplify** - Direct GitHub integration
- **Docker** - Use the included Dockerfile (if you add one)
- **Self-hosted** - Use `bun run build` and `bun start`

## 🎨 Customization Guide

### Using This as a Template

1. **Fork this repository**
2. **Update personal data** in `src/data/*.json`
3. **Modify colors** in `src/app/globals.css`
4. **Replace blog posts** in `src/app/posts/`
5. **Update metadata** in `src/app/layout.tsx`
6. **Update OG image** in `src/app/opengraph-image.tsx`
7. **Deploy** to your hosting provider

### Design Customization

The design uses the CSS variables above for theming; change them in `src/app/globals.css`.

### Component Customization

- **Page layout**: `src/components/transcript/PageShell.tsx` and `Frame.tsx`
- **Questions, answers and notes**: `QA.tsx`, `NotesPanel.tsx`, `NoteGroup.tsx` in `src/components/transcript/`
- **Home conversation**: `src/components/home/` and `src/data/conversation.json`
- **Footer**: `src/components/site/SiteFooter.tsx` and `src/lib/tea-hills.ts`

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 👤 Author

**Shakirul Hasan Khan**

- Website: [https://shakirul.com](https://shakirul.com)
- GitHub: [@KhanShaheb34](https://github.com/KhanShaheb34)
- LinkedIn: [shakirulhasan](https://linkedin.com/in/shakirulhasan)
- X: [@shaakirul](https://x.com/shaakirul)

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to check the [issues page](https://github.com/KhanShaheb34/portfolio/issues).

### How to Contribute

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## ⭐ Show Your Support

Give a ⭐️ if this project helped you or if you like the design!

## 📞 Support

If you have any questions or need help with customization:

- Open an [issue](https://github.com/KhanShaheb34/portfolio/issues)
- LinkedIn: [Message me](https://linkedin.com/in/shakirulhasan)

## 🙏 Acknowledgments

- Built with [Next.js](https://nextjs.org/)
- Styled with [Tailwind CSS](https://tailwindcss.com/)
- Code quality by [Ultracite](https://github.com/KhanShaheb34/ultracite)
- Hosted on [Vercel](https://vercel.com)

---

<p align="center">Made with ❤️ by <a href="https://shakirul.com">Shakirul Hasan Khan</a></p>
