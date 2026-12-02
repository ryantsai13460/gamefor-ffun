const questLabels = {
  locked: 'Locked',
  offered: 'Available',
  active: 'In progress',
  ready: 'Reward ready',
  claimed: 'Complete'
};
function rewardText(reward, format = String) {
  return ['gold', 'crystals', 'ascension'].filter(key => reward?.[key] > 0).map(key =>
    format(reward[key]) + ' ' + { gold: 'Gold', crystals: 'Crystals', ascension: 'Ascension' }[key]).join(' · ');
}

export function createStoryHud({ el, button }, { onMode, onSkip, onQuests, onOpening, onStarterLab, onResumeRestart }) {
  const root = el('aside', 'pv-story-hud');
  root.setAttribute('aria-label', 'Story and guided mode');
  root.hidden = true;
  const copy = el('div', 'pv-story-hud-copy');
  const heading = el('strong');
  const detail = el('p');
  detail.setAttribute('aria-live', 'polite');
  copy.append(heading, detail);
  const choice = el('div', 'pv-story-hud-actions');
  choice.append(button('Guided Mode', () => onMode('guided'), { primary: true }), button('Free Exploration', () => onMode('free')));
  if (onOpening) choice.append(button('Watch opening', onOpening));
  const lab = onStarterLab ? button('Meet the starters', onStarterLab) : undefined;
  if (lab) choice.append(lab);
  const restart = button('Watch opening', onResumeRestart, { primary: true });
  restart.classList.add('pv-restart-resume');
  restart.hidden = true;
  const actions = el('div', 'pv-story-hud-actions');
  const journal = button('Quests', onQuests, { label: 'Open quest journal' });
  const skip = button('Skip step', onSkip);
  actions.append(journal, skip);
  root.append(copy, choice, actions, restart);
  let signature;

  function update({ showChoice, showStarterLab, step, stepNumber, stepCount, quest, hide, restartStage }) {
    root.hidden = Boolean(hide) || !restartStage && !showChoice && !step && !quest;
    if (root.hidden) return;
    if (lab) lab.hidden = !showStarterLab;
    const view = restartStage ? 'restart' : showChoice ? 'welcome' : step ? 'guide' : 'quest';
    const title = restartStage || showChoice ? 'Welcome to Sunstep' : step ? step.title : quest.title;
    const objective = quest?.objectives?.find(item => !item.complete);
    const text = restartStage === 'opening' ? 'Your new adventure begins with the story of the Wayline.' :
      restartStage === 'starter' ? 'Meet Professor Pebble and pick your first companion.' :
      showChoice ? 'Learn the first steps with a guide, or find your own route.' : step ? step.description :
      objective ? objective.label + (objective.target > 1 ? ' · ' + objective.current + '/' + objective.target : '') :
        'Open the journal to claim your reward.';
    const key = [view, title, text, stepNumber, stepCount].join('|');
    if (key === signature) return;
    signature = key;
    root.dataset.storyHud = view;
    heading.textContent = title;
    detail.textContent = step ? stepNumber + '/' + stepCount + ' · ' + text : text;
    restart.hidden = !restartStage;
    restart.textContent = restartStage === 'starter' ? 'Choose a starter' : 'Watch opening';
    choice.hidden = Boolean(restartStage) || !showChoice;
    actions.hidden = Boolean(restartStage) || showChoice;
    skip.hidden = !step;
  }

  return { root, update };
}

function portrait({ el }, character) {
  const shell = el('div', 'pv-story-portrait');
  shell.setAttribute('aria-hidden', 'true');
  shell.append(el('span', 'pv-story-portrait-mark', character.name.split(' ').map(word => word[0]).slice(0, 2).join('')));
  if (/^[a-z][a-z-]*$/.test(character.id)) {
    const image = el('img');
    image.src = new URL('./story-portraits/' + character.id + '.png', import.meta.url).href;
    image.alt = '';
    image.width = image.height = 192;
    // A missing asset leaves the visual fallback in place without hiding the speaker's name.
    image.addEventListener('error', () => image.remove(), { once: true });
    shell.append(image);
  }
  return shell;
}

export function createStoryDialogue({ el, button }, character, { questForId, canAccept, onAnswer, onAccept, onJournal, onClose }) {
  const dialog = el('dialog', 'pv-story-dialog');
  dialog.setAttribute('aria-labelledby', 'pv-story-speaker');
  const header = el('div', 'pv-story-speaker');
  const role = el('span', 'pv-story-caption', character.title);
  const title = el('h2', '', character.name);
  title.id = 'pv-story-speaker';
  header.append(role, title);

  const body = el('div', 'pv-story-dialog-body');
  const text = el('p', 'pv-story-line');
  text.setAttribute('aria-live', 'polite');
  const options = el('div', 'pv-story-dialog-options');
  const actions = el('div', 'pv-story-dialog-actions');
  body.append(portrait({ el }, character), text, options, actions);
  dialog.append(header, body);
  let index = 0;
  let answer = '';
  let asking = false;

  function finish() { dialog.close(); }

  function render(focus = false) {
    const current = character.lines[index];
    const offered = character.questIds.map(questForId).filter(quest => quest?.status === 'offered');
    options.replaceChildren();
    actions.replaceChildren();
    if (answer) {
      text.textContent = answer;
      actions.append(button('Continue', () => { answer = ''; render(true); }, { primary: true }),
        button('Skip dialogue', () => { answer = ''; index = character.lines.length; render(true); }));
    } else if (current) {
      text.textContent = current.text;
      if (current.choices?.length) {
        for (const choice of current.choices) {
          options.append(button(choice.label, async () => {
            if (asking) return;
            asking = true;
            for (const item of options.children) item.disabled = true;
            try {
              const reply = await onAnswer(choice.id);
              if (!dialog.open) return;
              if (reply?.type === 'error' || !reply) {
                text.textContent = reply?.message || 'Wait a moment before answering again.';
                for (const item of options.children) item.disabled = false;
                return;
              }
              index += 1;
              answer = choice.response || '';
              render(true);
            } finally {
              asking = false;
            }
          }, { key: choice.id }));
        }
      }
      if (!current.choices?.length) {
        actions.append(button('Continue', () => { index += 1; render(true); }, { primary: true }));
      }
      actions.append(button('Skip dialogue', () => { index = character.lines.length; render(true); }));
    } else {
      text.textContent = offered.length ? 'I have something for you to work on.' : 'Good luck on the trail, explorer.';
      for (const quest of offered) {
        const offer = el('article', 'pv-story-offer');
        offer.append(el('h3', '', quest.title), el('p', '', quest.description),
          button('Accept quest', async () => {
            if (asking || !canAccept()) return;
            asking = true;
            try {
              const reply = await onAccept(quest.id);
              if (dialog.open) render(true);
              if (reply?.type === 'error' && dialog.open) text.textContent = reply.message;
              else if (reply?.type === 'quest-accepted' && dialog.open) text.textContent = 'I’ve added it to your quest journal.';
            } finally {
              asking = false;
            }
          }, { label: 'Accept ' + quest.title, primary: true }));
        options.append(offer);
      }
      actions.append(button('Quest journal', () => { finish(); onJournal(); }), button('Done', finish, { primary: !offered.length }));
    }
    if (focus) (options.querySelector('button') || actions.querySelector('button'))?.focus();
  }

  const close = button('Close dialogue', finish, { className: 'pv-button pv-story-close' });
  header.append(close);
  dialog.addEventListener('close', onClose, { once: true });
  render();
  return { dialog, focus: () => (options.querySelector('button') || actions.querySelector('button') || close).focus() };
}

export function renderQuestJournal({ el, button }, { quests, activeQuest, characterName, format, onAccept, onTrack, onClaim }) {
  const root = el('section', 'pv-quest-log');
  const completed = quests.filter(quest => quest.status === 'claimed').length;
  const heading = el('div', 'pv-quest-header');
  const title = el('h2', '', 'Quest journal');
  title.tabIndex = -1;
  title.dataset.focusKey = 'quest-heading';
  heading.append(title, el('p', '', completed + ' of ' + quests.length + ' quests complete'));
  const cards = el('div', 'pv-quest-list');

  for (const quest of quests) {
    const card = el('article', 'pv-quest-card');
    card.dataset.questId = quest.id;
    card.dataset.questStatus = quest.status;
    const title = el('div', 'pv-quest-title');
    title.append(el('span', 'pv-story-caption', quest.category),
      el('span', 'pv-quest-status', activeQuest === quest.id && quest.status === 'active' ? 'Tracking' : questLabels[quest.status]));
    const person = characterName(quest.characterId);
    card.append(title, el('h3', '', quest.title), el('p', '', quest.description));
    if (person) card.append(el('p', 'pv-quest-contact', quest.status === 'locked' && !quest.prerequisite ? 'Talk to ' + person : person));
    if (quest.status === 'locked') {
      const prerequisite = quests.find(other => other.id === quest.prerequisite);
      if (prerequisite) card.append(el('p', 'pv-quest-contact', 'Complete ' + prerequisite.title));
    } else {
      const list = el('ul', 'pv-quest-objectives');
      for (const objective of quest.objectives) {
        const item = el('li');
        item.dataset.complete = String(objective.complete);
        const counter = Math.min(objective.current, objective.target) + '/' + objective.target;
        item.append(el('span', '', objective.label), el('strong', '', objective.complete ? 'Complete' : counter));
        list.append(item);
      }
      card.append(list);
    }
    const reward = rewardText(quest.reward, format);
    if (reward) card.append(el('p', 'pv-quest-reward', reward));
    const actions = el('div', 'pv-quest-actions');
    if (quest.status === 'offered') actions.append(button('Accept quest', () => onAccept(quest.id),
      { key: 'quest-accept-' + quest.id, label: 'Accept ' + quest.title, primary: true }));
    if (['active', 'ready'].includes(quest.status)) actions.append(button(activeQuest === quest.id ? 'Stop tracking' : 'Track quest',
      () => onTrack(quest.id), { key: 'quest-track-' + quest.id, pressed: activeQuest === quest.id,
        label: (activeQuest === quest.id ? 'Stop tracking ' : 'Track ') + quest.title }));
    if (quest.status === 'ready') actions.append(button('Claim reward', () => onClaim(quest.id),
      { key: 'quest-claim-' + quest.id, label: 'Claim ' + quest.title, primary: true }));
    if (actions.childElementCount) card.append(actions);
    cards.append(card);
  }
  root.append(heading, cards);
  return root;
}
