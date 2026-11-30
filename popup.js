import {getSyncStorageValue, setSyncStorageValue} from "./storage.js"

const useSameAircraftTypeCheckbox = document.getElementById("useSameAircraftType");
setStorageState(useSameAircraftTypeCheckbox);
useSameAircraftTypeCheckbox.addEventListener("change", handleCheckboxChange);

const useSameDepartureTimeCheckbox = document.getElementById("useSameDepartureTime");
setStorageState(useSameDepartureTimeCheckbox);
useSameDepartureTimeCheckbox.addEventListener("change", handleCheckboxChange);

async function handleCheckboxChange() {
    console.log(this.id, this.checked);
    await setSyncStorageValue(this.id, this.checked);
    console.log(await getSyncStorageValue(this.id));
}

async function setStorageState(checkboxEl)  {
    const state = await getSyncStorageValue(checkboxEl.id);
    console.log(state);
    checkboxEl.checked = state;
}