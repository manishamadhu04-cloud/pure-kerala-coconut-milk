const stages = [
  {
    folder: "FOLDER1",
    prefix: "Coconut_falls_and_splits_604cc815_t0-3.8_1-",
    count: 90,
    title: "Coconut falls & splits",
  },
  {
    folder: "FOLDER2",
    prefix: "Coconut_cracking_and_splitting_a_194ca7d7-",
    count: 117,
    title: "Cracking & splitting",
  },
  {
    folder: "FOLDER3",
    prefix: "Coconut_pieces_falling_into_grinder_543c2cd9-",
    count: 117,
    title: "Pieces into the grinder",
  },
  {
    folder: "FOLDER4",
    prefix: "Coconut_milk_pouring_from_grinder_ae65dc28-",
    count: 117,
    title: "Fresh milk pours out",
  },
  {
    folder: "FOLDER5",
    prefix: "Coconut_milk_filling_brass_uruli_b9fe661b-",
    count: 117,
    title: "Milk fills the brass uruli",
  },
  {
    folder: "FOLDER6",
    prefix: "Uruli_pouring_milk_into_packaging_3cab7ebe-",
    count: 117,
    title: "Milk into packaging",
  },
];

const timeline = document.querySelector(".timeline");
const canvas = document.querySelector("#sequence-canvas");
const progressBar = document.querySelector(".timeline-progress span");
const scrollIndicator = document.querySelector(".scroll-indicator");
const finalBrand = document.querySelector(".final-brand");
const finalLogo = document.querySelector(".final-logo");
const finalNav = document.querySelector(".final-nav");
const finalNavToggle = document.querySelector(".final-nav-toggle");
const contactForm = document.querySelector("#contact-form");
const formStatus = document.querySelector("#form-status");
const cache = new Map();
let scrollScheduled = false;
let resizeScheduled = false;
let currentTimelineFrame = 0;
let selectedFolder = "";
const originalFrames = [];
const timelineEntries = [];
const timelineScrollDistances = [];
const timelineCumulativeDistances = [];
const boundaryCrossfadeFrames = 12;
const pixelsPerFrame = 5;
const holdDistance = 900;

stages.forEach((stage, stageIndex) => {
  for (let index = 0; index < stage.count; index += 1) {
    originalFrames.push({ stage, stageIndex, index });
  }
});

function frameUrl(stage, index, folder = selectedFolder) {
  const number = String(index + 1).padStart(4, "0");
  return `${folder}/${stage.folder}/${stage.prefix}${number}.jpg`;
}

function buildTimeline() {
  const addTimelineEntry = (entry) => {
    timelineEntries.push(entry);
    const stageIndex = originalFrames[entry.sourceA].stageIndex;
    const scrollDistance = stageIndex === 0
      ? 5.5
      : stageIndex === stages.length - 1
        ? 6.5
        : 5;
    timelineScrollDistances.push(scrollDistance);
    const previousDistance = timelineCumulativeDistances.length
      ? timelineCumulativeDistances[timelineCumulativeDistances.length - 1]
      : 0;
    timelineCumulativeDistances.push(previousDistance + scrollDistance);
  };
  let originalIndex = 0;
  while (originalIndex < originalFrames.length) {
    addTimelineEntry({ sourceA: originalIndex, sourceB: originalIndex, alpha: 0 });
    const frame = originalFrames[originalIndex];
    const isFolderEnd = frame.index === frame.stage.count - 1;
    if (isFolderEnd && originalIndex < originalFrames.length - 1) {
      for (let crossfadeIndex = 1; crossfadeIndex <= boundaryCrossfadeFrames; crossfadeIndex += 1) {
        addTimelineEntry({
          sourceA: originalIndex,
          sourceB: originalIndex + 1,
          alpha: crossfadeIndex / boundaryCrossfadeFrames,
        });
      }
      originalIndex += 1;
    } else {
      originalIndex += 1;
    }
  }
  const totalAnimationDistance = timelineCumulativeDistances[timelineCumulativeDistances.length - 1];
  timeline.style.height = `${totalAnimationDistance + holdDistance + window.innerHeight}px`;
}

function timelineFrameAtScroll(scrollPosition) {
  const totalDistance = timelineCumulativeDistances[timelineCumulativeDistances.length - 1];
  const boundedScroll = Math.min(totalDistance, Math.max(0, scrollPosition));
  if (boundedScroll >= totalDistance) {
    return timelineEntries.length - 1;
  }
  let low = 0;
  let high = timelineCumulativeDistances.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (timelineCumulativeDistances[middle] < boundedScroll) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  const entryIndex = Math.min(low, timelineEntries.length - 1);
  const entryStart = entryIndex === 0 ? 0 : timelineCumulativeDistances[entryIndex - 1];
  const entryDistance = timelineScrollDistances[entryIndex];
  const localProgress = entryDistance === 0
    ? 0
    : (boundedScroll - entryStart) / entryDistance;
  return entryIndex + Math.min(1, Math.max(0, localProgress));
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(rect.width * dpr);
  const height = Math.round(rect.height * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

function drawEntry(entry) {
  const frameA = originalFrames[entry.sourceA];
  const frameB = originalFrames[entry.sourceB];
  const imageA = cache.get(frameUrl(frameA.stage, frameA.index));
  const imageB = entry.sourceA === entry.sourceB
    ? imageA
    : cache.get(frameUrl(frameB.stage, frameB.index));
  if (!imageA || !imageA.complete || !imageB || !imageB.complete) return;

  resizeCanvas();
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  drawImageCover(context, imageA, 1 - entry.alpha);
  if (entry.alpha > 0) {
    context.globalAlpha = entry.alpha;
    drawImageCover(context, imageB, 1);
    context.globalAlpha = 1;
  }
}

function drawImageCover(context, image, alpha) {
  const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  const x = (canvas.width - width) / 2;
  const y = (canvas.height - height) / 2;
  context.globalAlpha = alpha;
  context.drawImage(image, x, y, width, height);
  context.globalAlpha = 1;
}

function loadImage(sourceA, sourceB) {
  const sources = new Set([sourceA, sourceB]);
  for (let offset = 1; offset <= 8; offset += 1) {
    if (sourceA + offset < originalFrames.length) sources.add(sourceA + offset);
  }
  for (let offset = 1; offset <= 4; offset += 1) {
    if (sourceA - offset >= 0) sources.add(sourceA - offset);
  }
  sources.forEach((source) => {
    const frame = originalFrames[source];
    const url = frameUrl(frame.stage, frame.index);
    if (cache.has(url)) return;
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      const currentEntry = entryAt(currentTimelineFrame);
      const currentA = originalFrames[currentEntry.sourceA];
      const currentB = originalFrames[currentEntry.sourceB];
      if ((frame.stage === currentA.stage && frame.index === currentA.index) ||
          (frame.stage === currentB.stage && frame.index === currentB.index)) {
        drawEntry(currentEntry);
      }
    };
    image.onerror = () => console.error(`Unable to load frame: ${url}`);
    image.src = url;
    cache.set(url, image);
  });
}

function preloadAll() {
  const currentEntry = entryAt(currentTimelineFrame);
  const priorityFrames = [
    originalFrames[currentEntry.sourceA],
    originalFrames[currentEntry.sourceB],
  ];
  const priorityUrls = new Set();
  priorityFrames.forEach((frame) => {
    const url = frameUrl(frame.stage, frame.index);
    priorityUrls.add(url);
    if (cache.has(url)) return;
    const image = new Image();
    image.decoding = "async";
    image.onload = () => drawEntry(entryAt(currentTimelineFrame));
    image.onerror = () => console.error(`Unable to load priority frame: ${url}`);
    image.src = url;
    cache.set(url, image);
  });
  let batchStart = 0;
  const batchSize = 12;
  const preloadNextBatch = () => {
    const batch = originalFrames.slice(batchStart, batchStart + batchSize);
    batchStart += batchSize;
    if (batch.length === 0) return;
    let remaining = batch.length;
    batch.forEach((frame) => {
      const url = frameUrl(frame.stage, frame.index);
      if (priorityUrls.has(url) || cache.has(url)) {
        remaining -= 1;
        if (remaining === 0) window.setTimeout(preloadNextBatch, 16);
        return;
      }
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        remaining -= 1;
        if (remaining === 0) window.setTimeout(preloadNextBatch, 16);
      };
      image.onerror = () => {
        console.error(`Unable to preload frame: ${url}`);
        remaining -= 1;
        if (remaining === 0) window.setTimeout(preloadNextBatch, 16);
      };
      image.src = url;
      cache.set(url, image);
    });
  };
  window.setTimeout(preloadNextBatch, 50);
}

function entryAt(timelineFrame) {
  const floor = Math.floor(timelineFrame);
  const ceil = Math.min(timelineEntries.length - 1, Math.ceil(timelineFrame));
  const fraction = timelineFrame - floor;
  const entryA = timelineEntries[floor];
  const entryB = timelineEntries[ceil];
  if (fraction === 0) {
    return entryA;
  }
  if (entryA.alpha === 1 &&
      entryB.sourceA === entryA.sourceB &&
      entryB.sourceA === entryB.sourceB) {
    return entryB;
  }
  if (entryB.alpha === 1 &&
      entryA.sourceA === entryB.sourceB &&
      entryA.sourceA === entryA.sourceB) {
    return entryA;
  }
  if (entryA.sourceA === entryB.sourceA && entryA.sourceB === entryB.sourceB) {
    const alpha = entryA.alpha * (1 - fraction) + entryB.alpha * fraction;
    return { sourceA: entryA.sourceA, sourceB: entryA.sourceB, alpha };
  }
  if (entryA.sourceA === entryA.sourceB && entryB.sourceA === entryB.sourceB) {
    return {
      sourceA: entryA.sourceA,
      sourceB: entryB.sourceA,
      alpha: fraction,
    };
  }
  const sourceA = entryA.sourceA;
  const sourceB = entryB.sourceA === entryB.sourceB
    ? entryB.sourceA
    : entryB.sourceB;
  const alpha = entryA.alpha * (1 - fraction) + entryB.alpha * fraction;
  return { sourceA, sourceB, alpha };
}

function updateFromScroll() {
  scrollScheduled = false;
  const rect = timeline.getBoundingClientRect();
  const scrollPosition = Math.max(0, -rect.top);
  const totalAnimationDistance = timelineCumulativeDistances[timelineCumulativeDistances.length - 1];
  const animationProgress = Math.min(1, Math.max(0, scrollPosition / totalAnimationDistance));
  const timelineFrame = timelineFrameAtScroll(scrollPosition);
  currentTimelineFrame = timelineFrame;
  const entry = entryAt(timelineFrame);
  loadImage(entry.sourceA, entry.sourceB);
  drawEntry(entry);
  progressBar.style.transform = `scaleX(${animationProgress})`;
  scrollIndicator.style.opacity = `${Math.min(1, Math.max(0, 1 - (animationProgress - 0.04) / 0.08))}`;
  const finalReveal = animationProgress < 0.94
    ? 0
    : Math.min(1, Math.max(0, (animationProgress - 0.94) / 0.04));
  const easedReveal = finalReveal * finalReveal * (3 - 2 * finalReveal);
  finalBrand.style.clipPath = `inset(0 ${100 - easedReveal * 100}% 0 0)`;
  finalBrand.style.transform = `translate(${(1 - easedReveal) * -4.5}rem, -50%)`;
  const finalSectionReveal = animationProgress < 0.82
    ? 0
    : Math.min(1, Math.max(0, (animationProgress - 0.82) / 0.06));
  const easedSectionReveal = finalSectionReveal * finalSectionReveal * (3 - 2 * finalSectionReveal);
  finalLogo.style.clipPath = `inset(0 ${100 - easedSectionReveal * 100}% 0 0)`;
  finalNav.style.clipPath = `inset(0 0 0 ${100 - easedSectionReveal * 100}%)`;
  finalNav.style.pointerEvents = easedSectionReveal > 0.05 ? "auto" : "none";

  const originalIndex = Math.round(entry.sourceA);
  const frame = originalFrames[originalIndex];
}

function requestScrollUpdate() {
  if (scrollScheduled) return;
  scrollScheduled = true;
  window.requestAnimationFrame(updateFromScroll);
}

function requestResize() {
  if (resizeScheduled) return;
  resizeScheduled = true;
  window.requestAnimationFrame(() => {
    resizeScheduled = false;
    resizeCanvas();
    drawEntry(entryAt(currentTimelineFrame));
  });
}

async function decodeStaticImage(image) {
  if (typeof image.decode === "function") {
    await image.decode();
    return;
  }
  if (image.complete && image.naturalWidth > 0) return;
  await new Promise((resolve, reject) => {
    image.addEventListener("load", resolve, { once: true });
    image.addEventListener("error", reject, { once: true });
  });
}

async function initializeWebsite() {
  try {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.querySelectorAll("img")).map(decodeStaticImage),
    );
  } catch (error) {
    console.error("Unable to initialize animations because fonts or static images failed to load.", error);
    return;
  }

  selectedFolder = window.innerWidth <= 700 ? "webframes" : "webframes_hd";
  buildTimeline();
  preloadAll();
  window.addEventListener("scroll", requestScrollUpdate, { passive: true });
  window.addEventListener("resize", () => {
    const nextFolder = window.innerWidth <= 700 ? "webframes" : "webframes_hd";
    if (nextFolder !== selectedFolder) {
      selectedFolder = nextFolder;
      cache.clear();
      preloadAll();
    }
    requestResize();
  });
  requestScrollUpdate();
}

contactForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!contactForm.checkValidity()) {
    contactForm.reportValidity();
    return;
  }
  formStatus.textContent = "Message prepared. A delivery endpoint is required to receive submissions.";
});

function closeFinalNav() {
  finalNav.classList.remove("is-open");
  finalNavToggle.setAttribute("aria-expanded", "false");
  finalNavToggle.setAttribute("aria-label", "Open navigation");
}

finalNavToggle.addEventListener("click", () => {
  const isOpen = finalNav.classList.toggle("is-open");
  finalNavToggle.setAttribute("aria-expanded", String(isOpen));
  finalNavToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
});

finalNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", closeFinalNav);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeFinalNav();
});

document.addEventListener("click", (event) => {
  if (!finalNav.contains(event.target)) closeFinalNav();
});
initializeWebsite();
