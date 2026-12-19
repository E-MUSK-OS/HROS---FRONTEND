/**
 * HROS Automated Responsive & Overflow Verification Script (STEP 5)
 *
 * Usage:
 *   npx ts-node scripts/responsive-check.ts
 *   BASE_URL=https://hros-frontend.vercel.app npx ts-node scripts/responsive-check.ts
 *
 * Checks every route at 320, 375, 425, 768, 1024, 1440, 1920, 2560px + phone landscape
 * in both light and dark modes, saving screenshots under ./screenshots/.
 */
import fs from 'fs';
import path from 'path';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');

const VIEWPORTS = [
  { name: 'mobile-s-320', width: 320, height: 640 },
  { name: 'mobile-m-375', width: 375, height: 667 },
  { name: 'mobile-l-425', width: 425, height: 812 },
  { name: 'mobile-landscape-667', width: 667, height: 375 },
  { name: 'mobile-landscape-844', width: 844, height: 390 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'laptop-l-1440', width: 1440, height: 900 },
  { name: 'desktop-1920', width: 1920, height: 1080 },
  { name: 'ultrawide-2560', width: 2560, height: 1440 },
];

const PUBLIC_ROUTES = [
  '/',
  '/login',
  '/register',
  '/forgot-password',
  '/why-hros',
  '/features',
  '/security',
  '/faq',
  '/workspaces',
  '/master-portal/login',
];

const DASHBOARD_ROUTES = [
  '/dashboard',
  '/projects',
  '/tasks',
  '/reports',
  '/leaves',
  '/salary',
  '/calendar',
  '/chat',
  '/announcements',
  '/notifications',
  '/team',
  '/departments',
  '/invitations',
  '/analytics',
  '/settings',
  '/profile',
  '/user-chats',
  '/master-admin',
];

interface Issue {
  route: string;
  viewport: string;
  theme: 'light' | 'dark';
  type: string;
  detail: string;
}

async function run() {
  let playwright: any;
  try {
    const pkgName = 'playwright';
    playwright = await import(pkgName);
  } catch {
    console.error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
    process.exit(1);
  }

  const outDir = path.join(process.cwd(), 'screenshots');
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await playwright.chromium.launch({ headless: true });
  const issues: Issue[] = [];

  const testEmail = process.env.TEST_EMAIL;
  const testPassword = process.env.TEST_PASSWORD;

  const context = await browser.newContext();
  const page = await context.newPage();

  let loggedIn = false;
  if (testEmail && testPassword) {
    try {
      await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle', timeout: 20000 });
      await page.fill('input[type="email"]', testEmail);
      await page.fill('input[type="password"]', testPassword);
      await page.click('button[type="submit"]');
      await page.waitForTimeout(2500);
      loggedIn = !page.url().includes('/login');
    } catch (e: any) {
      console.warn('Optional login failed, checking public routes only:', e?.message);
    }
  }

  const routesToCheck = loggedIn ? [...PUBLIC_ROUTES, ...DASHBOARD_ROUTES] : PUBLIC_ROUTES;

  for (const theme of ['light', 'dark'] as const) {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of routesToCheck) {
        await page.addInitScript((t: string) => {
          localStorage.setItem('hros_theme', t);
        }, theme);

        try {
          await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
          await page.waitForTimeout(400);

          const report = await page.evaluate(() => {
            const docOverflow = document.documentElement.scrollWidth > window.innerWidth;
            const clippedTexts: string[] = [];
            const overflowingButtons: string[] = [];

            const els = Array.from(document.querySelectorAll('body *')) as HTMLElement[];
            for (const el of els) {
              const style = window.getComputedStyle(el);
              if (style.display === 'none' || style.visibility === 'hidden') continue;
              const rect = el.getBoundingClientRect();
              if (rect.width === 0 || rect.height === 0) continue;

              if (
                (el.tagName === 'P' || el.tagName === 'SPAN' || el.tagName === 'H1' || el.tagName === 'H2') &&
                style.overflow === 'hidden' &&
                style.textOverflow !== 'ellipsis' &&
                el.scrollWidth > el.clientWidth + 2
              ) {
                clippedTexts.push(`${el.tagName}:${(el.innerText || '').slice(0, 30)}`);
              }

              if (el.tagName === 'BUTTON' && el.parentElement) {
                const pRect = el.parentElement.getBoundingClientRect();
                if (rect.right > pRect.right + 4 || rect.right > window.innerWidth + 2) {
                  overflowingButtons.push((el.innerText || el.getAttribute('aria-label') || 'button').slice(0, 30));
                }
              }
            }

            return {
              docOverflow,
              scrollWidth: document.documentElement.scrollWidth,
              innerWidth: window.innerWidth,
              clippedCount: clippedTexts.length,
              clippedSample: clippedTexts.slice(0, 5),
              overflowingButtons: overflowingButtons.slice(0, 5),
            };
          });

          if (report.docOverflow) {
            issues.push({
              route,
              viewport: vp.name,
              theme,
              type: 'HORIZONTAL_SCROLL',
              detail: `scrollWidth=${report.scrollWidth} > innerWidth=${report.innerWidth}`,
            });
          }
          if (report.clippedCount > 0) {
            issues.push({
              route,
              viewport: vp.name,
              theme,
              type: 'CLIPPED_TEXT',
              detail: report.clippedSample.join(', '),
            });
          }
          if (report.overflowingButtons.length > 0) {
            issues.push({
              route,
              viewport: vp.name,
              theme,
              type: 'BUTTON_OVERFLOW',
              detail: report.overflowingButtons.join(', '),
            });
          }

          const safeRoute = route === '/' ? 'home' : route.replace(/[^a-zA-Z0-9_-]/g, '_');
          await page.screenshot({
            path: path.join(outDir, `${safeRoute}__${vp.name}__${theme}.png`),
            fullPage: false,
          });
        } catch (err: any) {
          issues.push({
            route,
            viewport: vp.name,
            theme,
            type: 'NAVIGATION_ERROR',
            detail: err?.message || 'Failed to load route',
          });
        }
      }
    }
  }

  await browser.close();
  console.log(`Checked ${routesToCheck.length} routes across ${VIEWPORTS.length} viewports x 2 themes.`);
  console.log(`Total issues found: ${issues.length}`);
  if (issues.length > 0) {
    console.table(issues);
    process.exit(1);
  }
}

run();
