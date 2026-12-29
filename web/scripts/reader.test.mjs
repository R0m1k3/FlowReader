// Run against the built app. No account, external requests or running server needed.
import assert from 'node:assert/strict';
import { test, before, after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const dist = new URL('../dist/', import.meta.url);
const origin = 'https://reader.test';
const now = new Date().toISOString();
const feed = { id: 'feed', title: 'Journal local', url: origin, unread_count: 2, created_at: now };
const articles = ['Sur les rives de la Meurthe', 'Entre les deux ponts'].map((title, i) => ({
    id: 'a' + i, title, url: origin + '/original', feed_title: feed.title, feed_id: feed.id,
    created_at: now, sort_at: now, is_read: false, is_favorite: false, reading_time: 2, word_count: 400,
}));
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); });
after(async () => { await browser?.close(); });

async function openApp(t, api, width = 390) {
    const page = await browser.newPage({
        viewport: { width, height: 844 }, hasTouch: true, serviceWorkers: 'block', locale: 'fr-FR',
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
    page.setDefaultTimeout(6000);
    await page.routeWebSocket('**/ws', () => {});
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (!url.pathname.startsWith('/api/v1/')) {
            const file = url.pathname.includes('.') ? url.pathname.slice(1) : 'index.html';
            return route.fulfill({ path: fileURLToPath(new URL(file, dist)) });
        }
        const path = url.pathname.slice('/api/v1/'.length);
        const response = await api?.(path, url.searchParams, route.request().method());
        if (response) return route.fulfill(response);
        const defaults = {
            'users/me': { id: 'user', email: 'lecteur@example.org' },
            feeds: [feed], folders: [], articles, 'articles/later': [], 'articles/later/count': { count: 0 },
        };
        if (path in defaults) return route.fulfill({ json: defaults[path] });
        const article = articles.find(a => path === 'articles/' + a.id);
        if (article) return route.fulfill({ json: { ...article, content: '<p>Article de test</p>' } });
        return route.fulfill({ status: 404, json: { error: 'Introuvable' } });
    });
    await page.goto(origin);
    await page.locator('[data-index="0"]').first().waitFor();
    return page;
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

test('Focus attend le serveur et annule seulement ses propres mises de côté', async t => {
    const stamp = '2026-01-02T03:04:05.123456Z';
    const calls = [];
    let changed = true;
    let excluded;
    const page = await openApp(t, async (path, params, method) => {
        if (path === 'articles' && params.get('limit') === '100') excluded = params.get('exclude_later');
        if (!path.endsWith('/later') || method === 'GET') return;
        calls.push([method, path, params.get('if_later_at')]);
        await pause(120);
        if (calls.length === 1) return { status: 500, json: { error: 'Échec' } };
        return { json: { changed, is_later: method === 'POST', later_at: method === 'POST' ? stamp : null } };
    });
    const position = n => page.getByText(n + ' sur 2', { exact: true }).waitFor();
    await button(page, 'Focus').click();
    await position(1);
    assert.equal(excluded, 'true');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.getByRole('alert').waitFor();
    assert.equal(calls.length, 1);
    await position(1);
    await button(page, 'Plus tard').click();
    await position(2);
    await page.keyboard.press('u');
    await position(1);
    assert.deepEqual(calls.at(-1), ['DELETE', 'articles/a0/later', stamp]);
    changed = false;
    await page.keyboard.press('ArrowLeft');
    await position(2);
    const count = calls.length;
    await page.keyboard.press('u');
    await position(1);
    assert.equal(calls.length, count);
    changed = true;
    await page.keyboard.press('ArrowLeft');
    await position(2);
    await page.keyboard.press('ArrowLeft');
    await button(page, 'Annuler la dernière action').click();
    await position(2);
    assert.deepEqual(calls.at(-1), ['DELETE', 'articles/a1/later', stamp]);
});

test('À lire quitte Plus tard et les commandes tiennent à 320 px', async t => {
    const page = await openApp(t, undefined, 320);
    const nav = page.getByRole('navigation', { name: 'Navigation', exact: true });
    await button(nav, 'Plus tard').click();
    await page.getByRole('heading', { name: 'Plus tard', exact: true }).waitFor();
    assert.equal(await nav.locator('[aria-current=page]').count(), 1);
    await nav.getByRole('button', { name: /À lire/ }).click();
    await page.getByRole('heading', { name: 'À lire', exact: true }).waitFor();
    await page.locator('[data-index="0"] h2 button').first().click();
    const actions = page.getByRole('navigation', { name: 'Actions sur l’article' });
    await button(actions, 'Suivant').waitFor();
    await actions.evaluate(el => Promise.all(el.closest('article').getAnimations().map(a => a.finished)));
    for (const target of await actions.getByRole('button').all()) {
        const box = await target.boundingBox();
        assert.ok(box.width >= 44 && box.height >= 44 && box.x >= 0 && box.x + box.width <= 320, JSON.stringify(box));
    }
    await button(actions, 'Partager').click();
    const menu = await page.getByRole('menu').boundingBox();
    assert.ok(menu.x >= 0 && menu.x + menu.width <= 320);
});

test('La recherche attend la bonne réponse, conserve les filtres vides et reprend la pagination', async t => {
    let fail = true;
    const page = await openApp(t, async (path, params) => {
        if (path !== 'articles/search') return;
        const q = params.get('q');
        const offset = Number(params.get('offset'));
        if (q === 'lent') await pause(400);
        if (params.get('favorites') === 'true') return { json: [] };
        if (offset && fail) return { status: 400, json: { error: 'Indisponible' } };
        return { json: Array.from({ length: offset ? 1 : 30 }, (_, i) => ({
            ...articles[0], id: 'r' + (offset + i), title: q + ' résultat ' + (offset + i),
        })) };
    });
    await page.keyboard.press('/');
    const dialog = page.getByRole('dialog', { name: 'Recherche' });
    const input = dialog.locator('input');
    await input.fill('Nancy');
    await dialog.getByText('Nancy résultat 0', { exact: true }).waitFor();
    await input.fill('lent');
    await input.press('Enter');
    await pause(300);
    await input.press('Enter');
    await dialog.getByText('lent résultat 0', { exact: true }).waitFor();
    await button(dialog, 'Favoris').click();
    await dialog.getByText('Aucun résultat avec ce filtre.').waitFor();
    await button(dialog, 'Tous').click();
    await page.waitForSelector('[role=dialog] button:enabled:text-is("Voir plus")');
    await button(dialog, 'Voir plus').press('Enter');
    await dialog.getByRole('alert').waitFor();
    assert.equal(await dialog.getByRole('option').count(), 30);
    fail = false;
    await button(dialog, 'Réessayer').click();
    await dialog.getByText('lent résultat 30', { exact: true }).waitFor();
    assert.equal(await dialog.getByRole('option').count(), 31);
});

test('Le thème sépia préserve les images et le magazine sans photo affiche le titre directement', async t => {
    const page = await openApp(t, undefined, 1024);
    await page.evaluate(() => {
        localStorage.setItem('flowreader-prefs', JSON.stringify({ state: { theme: 'sepia', view: 'magazine' }, version: 0 }));
    });
    await page.reload();
    await page.locator('html.sepia .article-grid [data-index="0"] h2').waitFor();
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).filter), 'none');
    const card = page.locator('.article-grid [data-index="0"] article');
    const distance = await card.evaluate(el => el.querySelector('h2').getBoundingClientRect().top - el.getBoundingClientRect().top);
    assert.ok(distance < 100);
});
