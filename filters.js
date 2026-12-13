"use strict";

// Keep focus on the trigger as the visitor explores the list. Only committing
// a choice updates the catalog, so Escape can discard a keyboard selection.
function createGameFilter(id, name, options, onChange) {
  const element = document.querySelector("#filter-template").content.firstElementChild.cloneNode(true);
  const label = element.querySelector("label");
  const button = element.querySelector("button");
  const valueLabel = button.querySelector("span");
  const list = element.querySelector("ul");
  const template = document.querySelector("#option-template");
  label.id = id + "-label";
  label.htmlFor = button.id = id;
  label.textContent = name;
  list.id = id + "-options";
  list.setAttribute("aria-labelledby", label.id);
  button.setAttribute("aria-labelledby", label.id);
  button.setAttribute("aria-controls", list.id);

  let selected = 0;
  let active = 0;
  let listeners;
  let prefix = "";
  let lastKeyTime = 0;
  const items = options.map(([, text], index) => {
    const item = template.content.firstElementChild.cloneNode(true);
    item.id = id + "-option-" + index;
    item.querySelector("span").textContent = text;
    item.addEventListener("click", () => commit(index));
    list.append(item);
    return item;
  });

  function select(index) {
    selected = index;
    valueLabel.textContent = options[index][1];
    items.forEach((item, i) => item.setAttribute("aria-selected", i === selected));
  }

  function highlight(index) {
    items[active].classList.remove("highlight");
    active = Math.max(0, Math.min(index, items.length - 1));
    const item = items[active];
    item.classList.add("highlight");
    button.setAttribute("aria-activedescendant", item.id);
    // Scroll just the choices, keeping the rest of the page still.
    const top = item.offsetTop - 5;
    const bottom = top + item.offsetHeight + 10;
    if (top < list.scrollTop) list.scrollTop = top;
    if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }

  function position() {
    const rect = button.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 16;
    const above = rect.top - 16;
    const flip = below < Math.min(235, list.scrollHeight + 4) && above > below;
    list.classList.toggle("above", flip);
    const row = items[0].offsetHeight;
    const frame = list.offsetHeight - list.clientHeight + items[0].offsetTop * 2;
    const room = (flip ? above : below) - frame;
    const rows = Math.max(1, Math.min(7, Math.floor(room / row)));
    list.style.maxHeight = rows * row + frame + "px";
    list.style.setProperty("--trigger-height", rect.height + "px");
    list.classList.toggle("align-end", rect.left + rect.width / 2 > window.innerWidth / 2);
  }

  function close() {
    listeners?.abort();
    list.hidden = true;
    button.setAttribute("aria-expanded", "false");
    button.removeAttribute("aria-activedescendant");
    prefix = "";
  }

  function closeOutside(event) {
    if (!element.contains(event.target)) close();
  }

  function open() {
    if (!list.hidden) return;
    button.focus({ preventScroll: true });
    list.hidden = false;
    button.setAttribute("aria-expanded", "true");
    position();
    highlight(selected);
    listeners = new AbortController();
    const { signal } = listeners;
    document.addEventListener("pointerdown", closeOutside, { signal });
    document.addEventListener("focusin", closeOutside, { signal });
    window.addEventListener("blur", close, { signal });
    window.addEventListener("resize", position, { signal });
    window.addEventListener("scroll", position, { signal, passive: true });
  }

  function commit(index) {
    close();
    button.focus({ preventScroll: true });
    if (index === selected) return;
    select(index);
    onChange();
  }

  button.addEventListener("click", () => list.hidden ? open() : close());
  // WebKit otherwise moves focus to the surrounding section before the click,
  // which dismisses the open list and immediately reopens it on a second tap.
  element.addEventListener("mousedown", event => event.preventDefault());
  button.addEventListener("keydown", event => {
    const key = event.key;
    if (event.ctrlKey || event.metaKey || event.isComposing) return;
    if (key === "Tab") {
      if (!list.hidden) commit(active);
      return;
    }
    if (key === "Escape" && !list.hidden) {
      event.stopPropagation();
      close();
    } else if (key === "Enter" || key === " ") {
      if (list.hidden) open();
      else commit(active);
    } else if (key === "ArrowDown" || key === "ArrowUp") {
      if (list.hidden) open();
      else highlight(active + (key === "ArrowDown" ? 1 : -1));
    } else if (key === "Home" || key === "End") {
      open();
      highlight(key === "Home" ? 0 : items.length - 1);
    } else if (key.length === 1 && /[a-z0-9]/i.test(key) && !event.altKey) {
      open();
      const letter = key.toLowerCase();
      if (event.timeStamp - lastKeyTime > 650 || prefix === letter) prefix = "";
      lastKeyTime = event.timeStamp;
      prefix += letter;
      for (let offset = 1; offset <= items.length; offset++) {
        const i = (active + offset) % items.length;
        if (options[i][1].toLowerCase().startsWith(prefix)) {
          highlight(i);
          break;
        }
      }
    } else return;
    event.preventDefault();
  });

  select(0);
  return {
    id, element, close,
    get text() { return options[selected][1]; },
    get value() { return options[selected][0]; },
    set value(value) {
      close();
      select(Math.max(0, options.findIndex(([key]) => key === value)));
    }
  };
}
