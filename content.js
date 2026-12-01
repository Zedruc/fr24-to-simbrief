const buttonContainersXpath = '//*[@id="app"]/div/div/div[3]/main/div/div[3]/div[1]/div/article/div[3]/div[4]/div/div/div[2] | //*[@id="app"]/div/div/div[3]/main/div/div[3]/div[1]/div/article/div[2]/div/div[2]';
const callsignContainerXpath = '//*[@id="app"]/div/div/div[3]/main/div/div[3]/div[1]/div/article/div[3]/div[1]/div/div[2]/p[2]';
const origContainerXpath = '//*[@id="app"]/div/div/div[3]/main/div/div[3]/div[1]/div/article/div[3]/div[2]/div/div[1]/p[1]'
const destContainerXpath = '//*[@id="app"]/div/div/div[3]/main/div/div[3]/div[1]/div/article/div[3]/div[2]/div/div[3]/p[1]'
const depTimeContainerXPath = '//*[@id="app"]/div/div/div[3]/main/div/div[3]/div[1]/div/article/div[3]/div[3]/dl/div[2]/dd';
const typeContainerXpath = '//*[@id="app"]/div/div/div[3]/main/div/div[3]/div[1]/div/article/div[3]/div[3]/dl/div[11]/dd/span[1]';
const registrationContainerXpath = '//*[@id="app"]/div/div/div[3]/main/div/div[3]/div[1]/div/article/div[3]/div[3]/dl/div[11]/dd/span[2]/span[1]/span'

// https://forum.navigraph.com/t/dispatch-redirect-guide/5299
const SB_DISPATCH_URL = "https://dispatch.simbrief.com/options/custom";
// airline=ABC
// fltnum=1234
// callsign
// type=B738
// orig=KORD
// dest=KSFO
// deph=16
// depm=30

const SVG_OPEN_IN_NEW = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#e3e3e3" class="non-scaling-stroke size-3"><path d="M5,21q-0.83,0-1.41-0.59T3,19V5Q3,4.17 3.59,3.59T5,3h7V5H5V19H19V12h2v7q0,0.82-0.59,1.41T19,21H5Zm4.7-5.3L8.3,14.3L17.6,5H14V3h7v7H19V6.4L9.7,15.7Z"/></svg>';

function getElementByXPath(path) {
    return document.evaluate(path, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
}

function getElementsByXPath(path) {
    const snapshot = document.evaluate(path, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    const elements = [];
    for (let i = 0; i < snapshot.snapshotLength; i++) elements.push(snapshot.snapshotItem(i));
    return elements;
}

let timer = null;
function scheduleInject() {
    if (timer) return;
    timer = setTimeout(async () => {
        timer = null;
        await addSimbriefButton();
    }, 500);
}

async function setSyncStorageValue(key, value) {
    await browser.storage.sync.set({ [key]: value });
}

async function getSyncStorageValue(key) {
    console.log(browser);
    
    const result = await browser.storage.sync.get([key]);
    return result[key];
}

function log(...args) {
    console.log("[FR24 to SB]", ...args);
}

function getTypeCode(type) {
    let match = type.match(/([A-Z0-9]{4})/) ?? [];
    return match[0] ?? "";
}

// get from website
async function getFlightOptions() {
    const [deph, depm] = getElementByXPath(depTimeContainerXPath).innerText.replaceAll("am", "").replaceAll("UTC", "").trim().split(":");
    const [callsign, fltnum] = getElementByXPath(callsignContainerXpath).innerText.split(/\s/);

    log(callsign, fltnum)

    const useSameType = await getSyncStorageValue("useSameAircraftType");
    const useSameTime = await getSyncStorageValue("useSameDepartureTime");

    log(useSameType, useSameTime)

    return {
        airline: callsign.slice(0, 3),
        fltnum: fltnum.replaceAll(/\D/g, ""),
        callsign,
        ...(useSameType ? { type: getTypeCode(getElementByXPath(typeContainerXpath).innerText) } : {}),
        reg: getElementByXPath(registrationContainerXpath).innerText,
        orig: getElementByXPath(origContainerXpath).innerText,
        dest: getElementByXPath(destContainerXpath).innerText,
        ...(useSameTime ? {
            deph: deph.padStart(2, "0"),
            depm: depm.padStart(2, "0")
        } : {})
    }
}

// simbrief query options
function buildDispatchUrl(flightOptions) {
    const url = new URL(SB_DISPATCH_URL);
    url.search = new URLSearchParams(flightOptions);
    return url.toString();
}

// html
async function createSimbriefButton() {
    const flightOptions = await getFlightOptions();
    log(flightOptions)
    let dispatchUrl = buildDispatchUrl(flightOptions);
    log(dispatchUrl)
    const anchor = document.createElement("a");
    anchor.dataset.simbrief = "1";
    anchor.href = dispatchUrl;
    anchor.target = "_new";
    anchor.ariaLabel = "Open in SimBrief";
    anchor.className = "flex shrink-0 items-center gap-1.5 rounded-radius-full bg-white/10 px-m py-s text-l2-strong text-semantic-text-primary transition-colors hover:bg-white/20 focus-visible:focus-ring active:bg-white/30";
    anchor.innerHTML = `${SVG_OPEN_IN_NEW} SimBrief`;
    return anchor;
}

function getFlightKey() {
    return getElementByXPath(callsignContainerXpath)?.innerText ?? "";
}

let running = false;
async function addSimbriefButton() {
    if (running) return;
    running = true;
    try {
        const key = getFlightKey();
        const containers = getElementsByXPath(buttonContainersXpath);
        if (!containers.length) {
            log("Could not find button container element");
            return;
        }
        const pending = containers.filter(c => c.querySelector("[data-simbrief]")?.dataset.flightKey !== key);
        if (!pending.length) return;
        log("Adding button to", pending.length, "container(s)");
        const button = await createSimbriefButton();
        button.dataset.flightKey = key;
        document.querySelectorAll("[data-simbrief]").forEach(el => el.remove());
        getElementsByXPath(buttonContainersXpath).forEach(c => c.appendChild(button.cloneNode(true)));
    } catch (e) {
        log(e);
    } finally {
        running = false;
    }
}

new MutationObserver(scheduleInject).observe(document, {
    childList: true,
    subtree: true
});
browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    if (!("useSameAircraftType" in changes) && !("useSameDepartureTime" in changes)) return;
    document.querySelectorAll("[data-simbrief]").forEach(async (el) => {
        if (!el) {
            // element somehow disappeared during the brief moment
            // between query selector and this loop
            el.remove();
            scheduleInject();
            return;
        }

        // else just update the url, prevents the button from flickering
        el.href = buildDispatchUrl(await getFlightOptions());
    });
});

scheduleInject();