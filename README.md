# Registration Alarm

A small browser script that **sounds an alarm when a disabled button on a web page becomes active**. You can use it for registrations, ticket sales and sign-ups that open at an unannounced time.

## Why?

The *Kimi From Here* event site said registration would open "in the coming days" but gave no date or time. Admission was free with registration, so spots were likely to go fast. I didn't want to keep refreshing the page all day, so I wrote this script to watch it for me and make noise when the greyed-out "Registration opening soon" button became active.

## How it works

- The script runs **inside the page you're watching**. A separate website or app can't read another site's page because browsers block cross-site access, but a script running on the page itself can.
- Every 20 seconds it **downloads a fresh copy of the page in the background** with `fetch()`, without reloading your tab. Then it checks whether the button:
  - no longer has the `disabled` attribute, or
  - no longer says "opening soon" (for example, the text disappeared).
- When either happens it:
  - plays a repeating beep, generated with the Web Audio API so no sound file is needed,
  - flashes the tab title (`🚨 REGISTRATION OPEN!`),
  - shows a desktop notification (if you allowed notifications).
- A small control panel in the bottom-right corner has **Start watching**, **Test sound** and **Stop alarm** buttons.

The **Start watching** click is required. Browsers don't let a page play sound until you've clicked something on it, and that click unlocks the audio so the alarm can play later.

## How to use it 

1. Open the page you want to watch (e.g. https://kimifromhere.com/en).
2. Press **F12** (or right-click → *Inspect*) and open the **Console** tab.
3. Paste the whole contents of `registration-alarm.user.js` and press **Enter**.
   - Chrome may ask you to type `allow pasting` first. Type it, press Enter, then paste again.
4. Click **▶ Start watching** in the panel that appears, then **🔊 Test sound** to check your volume.
5. Leave the tab open. You can switch to other tabs, but don't close or reload the tab (that removes the script, and you'd have to paste it again).

## Adapting it to other web pages

All the settings are near the top of the script. To watch a different page:

### 1. Find the button
On the new page, right-click the button → **Inspect**. You'll see something like:

```html
<button type="button" disabled class="x9zmUG_button x9zmUG_disabled x8eJNa_cta">Registration opening soon</button>
```

Note three things:
- whether it has the `disabled` attribute or a class containing `disabled`;
- its text (e.g. "opening soon", "sold out", "coming soon");
- a class name or attribute that identifies it.

### 2. Change the waiting text
```js
const SOON_TEXT = /opening soon/i;   // e.g. /coming soon|sold out|not available/i
```

### 3. Change how the button is found
In `findCtas()`, replace the class pattern and keywords with ones that match your button:
```js
/(^|\s)[\w-]*_cta(\s|$)/.test(el.getAttribute('class') || '') ||   // class name pattern
/registration|register|iscriviti|registrati/i.test(el.textContent || '')  // button text keywords
```
For example, for `<button id="buy-btn">` you could use `el.id === 'buy-btn'`.

In `isOpen()`, the active-button check also looks for `_cta` in the class name. Change that line to use the same pattern you chose for your button:
```js
/_cta/.test(el.getAttribute('class') || '') &&
```
If you don't change it, the script may never notice the button becoming active.

### 4. (Tampermonkey only) Change the site
```js
// @match        https://example.com/*
```

### 5. Adjust how often it checks
```js
const CHECK_EVERY_SECONDS = 20;
```
Don't go much lower than 15–20 seconds. Checking more often barely helps, and it puts unnecessary load on the site.

