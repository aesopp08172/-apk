"""Exercise the bundled game through Chromium with networking disabled."""
import argparse
import shutil
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ORIGIN = "https://appassets.androidplatform.net/index.html"
PLAY_TO_COMPLETION = """() => {
    for (let frame = 0; frame < 7200 && s.status === 'playing'; frame++) {
        const player = s.player, boss = s.boss;
        const dx = boss.x - player.x, dy = boss.y - player.y;
        const range = Math.hypot(dx, dy);
        const input = range > 60 ? {x: dx / range, y: dy / range} : {};
        if (boss.action === 'windup' && boss.duration - boss.t < 0.34) {
            input.guard = true;
        } else if (['idle', 'guard'].includes(player.action) && range < 88 && boss.action !== 'swing') {
            if (player.combo >= 2 && boss.action === 'recover' && player.stamina > 52) {
                input.heavy = true;
            } else {
                input.light = true;
            }
        }
        Duel.step(s, 1 / 60, input);
    }
}"""


def tap_pad(page, index):
    for pressed in (True, False):
        page.evaluate(
            "([i,v]) => {window.retroidPad.buttons[i] = {pressed:v, value:Number(v)}}",
            [index, pressed],
        )
        page.wait_for_timeout(85)


def check(browser, html):
    context = browser.new_context(viewport={"width": 960, "height": 540}, offline=True)
    page = context.new_page()
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request.url))
    # Android WebView also fulfills this origin with local assets.
    page.route(ORIGIN, lambda route: route.fulfill(content_type="text/html; charset=utf-8", body=html))
    page.goto(ORIGIN)
    stage = page.locator("#stage")
    expect(stage).to_have_attribute("data-state", "title")
    page.keyboard.press("Enter")
    expect(stage).to_have_attribute("data-state", "playing")
    assert page.evaluate("s.encounter") == "decisive-battle"
    page.keyboard.down("KeyD")
    page.wait_for_timeout(180)
    page.keyboard.up("KeyD")
    page.keyboard.press("KeyJ")
    page.keyboard.press("Escape")
    expect(stage).to_have_attribute("data-state", "paused")
    page.evaluate("""window.retroidPad = {
        id: 'Test controller', connected: true, mapping: 'standard', axes: [0,0,0,0],
        buttons: Array.from({length:17}, () => ({pressed:false, value:0}))
    }""")
    tap_pad(page, 9)
    expect(stage).to_have_attribute("data-state", "playing")
    before = page.evaluate("s.locked")
    tap_pad(page, 11)
    assert page.evaluate("s.locked") != before
    # Restore lock before allowing the test fighter to act.
    tap_pad(page, 11)
    page.evaluate(PLAY_TO_COMPLETION)
    expect(stage).to_have_attribute("data-state", "won")
    record = page.locator("#record").inner_text()
    page.reload()
    expect(stage).to_have_attribute("data-state", "title")
    assert record and page.locator("#record").inner_text() == record
    assert not errors, errors
    assert set(requests) == {ORIGIN}, requests
    print("PASS: offline startup, controller bridge, pause/resume, combat, win and save reload.")
    context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", type=Path)
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=shutil.which("chromium"), args=["--no-sandbox"])
        check(browser, args.html.read_text(encoding="utf-8"))
        browser.close()
