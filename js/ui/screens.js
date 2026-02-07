function setVisible(element, visible) {
  element.classList.toggle('hidden', !visible);
}

function formatBoardRow(entry) {
  const accuracy = Number(entry.accuracy || 0).toFixed(1);
  return `${entry.score} pts · ${accuracy}% · x${entry.combo}`;
}

export function createScreens({
  challenges,
  getFeaturedChallengeId,
  onOpenMode,
  onOpenSettings,
  onStartArcade,
  onOpenChallenges,
  onBackMain,
  onStartChallenge,
  onResume,
  onPauseSettings,
  onPauseMenu,
  onPlayAgain,
  onResultsMenu,
  onSaveSettings,
  onBackSettings,
}) {
  const layer = document.getElementById('screenLayer');
  const screens = {
    'main-menu': document.getElementById('screenMain'),
    'mode-select': document.getElementById('screenMode'),
    'challenge-select': document.getElementById('screenChallenges'),
    settings: document.getElementById('screenSettings'),
    pause: document.getElementById('screenPause'),
    results: document.getElementById('screenResults'),
  };

  const mainArcadeBoard = document.getElementById('mainArcadeBoard');
  const challengeList = document.getElementById('challengeList');
  const featuredChallengeText = document.getElementById('featuredChallengeText');

  const settingVolume = document.getElementById('settingVolume');
  const settingMuted = document.getElementById('settingMuted');
  const settingContrast = document.getElementById('settingContrast');
  const settingReducedMotion = document.getElementById('settingReducedMotion');

  const resultsTitle = document.getElementById('resultsTitle');
  const resultsSummary = document.getElementById('resultsSummary');
  const resultsMedal = document.getElementById('resultsMedal');
  const resultsAccuracy = document.getElementById('resultsAccuracy');
  const resultsCombo = document.getElementById('resultsCombo');
  const resultsXp = document.getElementById('resultsXp');
  const resultsLevel = document.getElementById('resultsLevel');

  let current = 'main-menu';

  function show(screenName) {
    current = screenName;
    const inGameOverlay = screenName === 'pause' || screenName === 'results';
    layer.classList.remove('hidden');

    for (const [name, node] of Object.entries(screens)) {
      setVisible(node, name === screenName);
    }

    if (screenName === 'pause' || screenName === 'results' || screenName.includes('menu') || screenName.includes('select') || screenName === 'settings') {
      layer.style.pointerEvents = 'auto';
    }

    if (!inGameOverlay && screenName === 'main-menu') {
      document.getElementById('btnOpenMode')?.focus();
    }
  }

  function hideAll() {
    current = 'playing';
    layer.classList.add('hidden');
    layer.style.pointerEvents = 'none';
    for (const node of Object.values(screens)) {
      node.classList.add('hidden');
    }
  }

  function getCurrentScreen() {
    return current;
  }

  function renderArcadeBoard(entries) {
    const list = Array.isArray(entries) ? entries.slice(0, 5) : [];
    mainArcadeBoard.innerHTML = '';
    if (list.length === 0) {
      const li = document.createElement('li');
      li.textContent = 'No entries yet. Start your first run.';
      mainArcadeBoard.append(li);
      return;
    }
    for (const entry of list) {
      const li = document.createElement('li');
      li.textContent = formatBoardRow(entry);
      mainArcadeBoard.append(li);
    }
  }

  function renderChallenges(selectedChallengeId = null) {
    const featuredId = getFeaturedChallengeId();
    const featured = challenges.find((challenge) => challenge.id === featuredId);

    featuredChallengeText.textContent = featured
      ? `Featured: ${featured.name} (${featured.id})`
      : 'Featured challenge unavailable';

    challengeList.innerHTML = '';

    for (const challenge of challenges) {
      const card = document.createElement('article');
      card.className = `challenge-card${challenge.id === featuredId ? ' featured' : ''}`;

      const heading = document.createElement('h3');
      heading.textContent = challenge.name;

      const description = document.createElement('p');
      description.textContent = challenge.description;

      const meta = document.createElement('div');
      meta.className = 'challenge-meta';
      meta.innerHTML = `
        <span class="pill">${challenge.rules.timeLimit}s</span>
        <span class="pill">${challenge.rules.lives} lives</span>
        <span class="pill">XP ${challenge.rewardXp}</span>
      `;

      const row = document.createElement('div');
      row.className = 'button-row';

      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = challenge.id === selectedChallengeId ? 'Selected' : 'Start';
      button.setAttribute('aria-label', `Start challenge ${challenge.name}`);
      button.addEventListener('click', () => onStartChallenge(challenge.id));

      row.append(button);
      card.append(heading, description, meta, row);
      challengeList.append(card);
    }
  }

  function fillSettingsForm(settings) {
    settingVolume.value = String(settings.masterVolume);
    settingMuted.checked = Boolean(settings.muted);
    settingContrast.checked = Boolean(settings.highContrast);
    settingReducedMotion.checked = Boolean(settings.reducedMotion);
  }

  function readSettingsForm() {
    return {
      masterVolume: Number(settingVolume.value),
      muted: settingMuted.checked,
      highContrast: settingContrast.checked,
      reducedMotion: settingReducedMotion.checked,
    };
  }

  function showResults(result) {
    resultsTitle.textContent = result.title;
    resultsSummary.textContent = result.summary;

    resultsMedal.className = 'medal';
    if (result.medal !== 'none') {
      resultsMedal.classList.add(result.medal);
      resultsMedal.textContent = result.medal.toUpperCase();
    } else {
      resultsMedal.textContent = 'NO MEDAL';
    }

    resultsMedal.classList.remove('reveal');
    void resultsMedal.offsetWidth;
    resultsMedal.classList.add('reveal');

    resultsAccuracy.textContent = `${result.accuracy.toFixed(1)}%`;
    resultsCombo.textContent = `x${result.bestCombo}`;
    resultsXp.textContent = `+${result.xpGain}`;
    resultsLevel.textContent = String(result.level);

    show('results');
  }

  document.getElementById('btnOpenMode')?.addEventListener('click', onOpenMode);
  document.getElementById('btnOpenSettingsMain')?.addEventListener('click', onOpenSettings);
  document.getElementById('btnStartArcade')?.addEventListener('click', onStartArcade);
  document.getElementById('btnOpenChallenges')?.addEventListener('click', onOpenChallenges);
  document.getElementById('btnBackMode')?.addEventListener('click', onBackMain);
  document.getElementById('btnBackChallenges')?.addEventListener('click', onOpenMode);

  document.getElementById('btnSaveSettings')?.addEventListener('click', () => {
    onSaveSettings(readSettingsForm());
  });
  document.getElementById('btnBackSettings')?.addEventListener('click', onBackSettings);

  document.getElementById('btnResume')?.addEventListener('click', onResume);
  document.getElementById('btnPauseSettings')?.addEventListener('click', onPauseSettings);
  document.getElementById('btnPauseMenu')?.addEventListener('click', onPauseMenu);

  document.getElementById('btnPlayAgain')?.addEventListener('click', onPlayAgain);
  document.getElementById('btnResultsMenu')?.addEventListener('click', onResultsMenu);

  return {
    show,
    hideAll,
    getCurrentScreen,
    renderArcadeBoard,
    renderChallenges,
    fillSettingsForm,
    readSettingsForm,
    showResults,
  };
}
