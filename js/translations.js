(function (GTW) {
  'use strict';

  GTW.TRANSLATIONS = {
    ru: {
      appTitle: 'Зелёный — Цвет Победы',
      appShortTitle: 'Зелёный',
      brandTop: 'ЗЕЛЁНЫЙ',
      brandBottom: 'ЦВЕТ ПОБЕДЫ',
      homeTagline: '3–12 игроков · 15 вопросов · Угадай ответ большинства',
      rulesBtn: 'Правила',
      installBtn: 'Установить',
      settingsAria: 'Настройки',
      resumeGameTitle: 'Продолжить партию',
      resumeGameSub: function (round, total, mode, variant) {
        return (
          'Вопрос ' +
          round +
          ' из ' +
          total +
          ' · ' +
          (mode === 'phone' ? 'На телефоне' : 'С планшетами') +
          (variant === 'mashup' ? ' · Смешанный' : '')
        );
      },
      deleteSavedGameAria: 'Удалить сохранённую игру',
      deleteSavedGameConfirm: 'Удалить сохранённую партию?',
      deleteBtn: 'Удалить',
      modePhoneShort: 'На телефоне',
      modeBoardsShort: 'С планшетами',
      chooseModeHeading: 'Выберите режим игры',
      modePhoneTitle: 'Полностью на телефоне',
      modePhoneDesc:
        'Передавайте телефон по кругу, скрытые ответы, автоподсчёт команд и очков',
      modeBoardsTitle: 'Игра с планшетами',
      modeBoardsDesc:
        'Карты вопросов на телефоне, игроки пишут на планшетах + опциональный счётчик',
      homeFooterNote:
        'Все данные сохраняются автоматически · Работает без интернета',

      backAria: 'Назад',
      homeAria: 'На главную',
      switchLanguageAria: 'Переключить язык (RU / EN)',
      openScoreboardAria: 'Открыть таблицу очков',
      scoresShortBtn: 'Счёт',
      openSettingsAria: 'Настройки и правила',
      closeAria: 'Закрыть',
      doneBtn: 'Готово',
      cancelBtn: 'Отмена',
      pointsShort: 'очк.',
      pointsCount: function (n) {
        return n + ' очк.';
      },
      playerDefaultName: function (index) {
        return 'Игрок ' + index;
      },

      teamGreen: 'Зелёная',
      teamOrange: 'Оранжевая',
      teamToggleAria: function (teamName) {
        return 'Команда: ' + teamName + '. Нажмите, чтобы перевернуть.';
      },

      cardTypes: {
        BEST_OF_THREE: 'Выбор из трёх',
        THIS_OR_THAT: 'Выбор из двух',
        FILL_IN_THE_BLANK: 'Бесконечный выбор',
        MEDIUM_MASHUP: 'Смешанный режим',
      },
      cardOrWord: 'ИЛИ',
      fillBlankHint: 'Впишите одно слово в пропуск',
      fillBlankSubhint:
        'Постарайтесь угадать слово, которое напишет большинство игроков!',
      cardCoverCount: function (round, total) {
        return 'Карта ' + round + ' из ' + total;
      },
      cardCoverOpen: 'Открыть вопрос',
      mashupCategoryLabel: 'КАТЕГОРИЯ',
      mashupDescriptorLabel: 'СЛОВО-АССОЦИАЦИЯ',
      mashupCardHint: function (descriptor) {
        return (
          'Придумайте слово или фразу на стыке пары (не используйте «' +
          descriptor +
          '»)'
        );
      },
      mashupSwapWordBtn: 'Другое слово',
      mashupShortLabel: 'Medium + Everything',
      replaceCardAria: 'Заменить карточку на другую того же типа',

      deckSettingsBtn: 'Настройки колод',
      deckSettingsTitle: 'Колоды и сыгранные карты',
      deckSettingsSub:
        'Сыгранные карты запоминаются и не повторяются, пока не закончится вся колода.',
      deckPlayedCount: function (used, total) {
        return 'Сыграно ' + used + ' из ' + total;
      },
      deckRemainingCount: function (left) {
        return 'Осталось: ' + left;
      },
      deckCompletedBadge: 'Все сыграны',
      resetDeckBtn: 'Сбросить',
      resetAllDecksBtn: 'Сбросить все колоды',

      timerLabel: 'Таймер на вопрос',
      timerDesc: 'Обратный отсчёт для обсуждения и ответов',
      timerDurationLabel: 'Длительность таймера',
      timerSecondsShort: function (sec) {
        return sec + ' сек';
      },
      timerToggleOnAria: 'Выключить таймер',
      timerToggleOffAria: 'Включить таймер',
      timerPauseAria: 'Пауза таймера',
      timerResumeAria: 'Запустить таймер',
      timerResetAria: 'Сбросить таймер',
      timerTimeUp: 'Время вышло!',
      timerReady: 'Таймер готов',

      undoRoundBtn: 'Отменить раунд',
      undoRoundAria: 'Отменить последний раунд',

      setupPhoneTitle: 'На одном телефоне',
      setupBoardsTitle: 'Игра с планшетами',
      setupSubtitle: function (rounds) {
        return 'Подготовка к партии · ' + rounds + ' карт';
      },
      variantHeading: 'Колода и правила',
      variantClassicTitle: 'Классика',
      variantClassicSub: function (rounds) {
        return '3 типа карт · ' + rounds + ' вопросов';
      },
      variantMashupTitle: 'Смешанный',
      variantMashupSub: 'Medium Team Wins Everything',
      roundLengthLabel: 'Длина партии',
      roundLengthOption: function (rounds) {
        return rounds + ' карт';
      },
      trackScoresTitle: 'Вести счёт и команды на телефоне',
      trackScoresDesc: 'Опциональный подсчёт очков (+ / −) и статусов команд',
      playersHeading: function (count) {
        return 'Игроки (' + count + '/12)';
      },
      minPlayersNote: 'Минимум 3 игрока',
      playerNameAria: function (index) {
        return 'Имя игрока ' + index;
      },
      removePlayerAria: function (name) {
        return 'Удалить игрока ' + name;
      },
      newPlayerPlaceholder: 'Имя нового игрока...',
      addPlayerBtn: 'Добавить',
      deckOnlyTitle: 'Режим «Только колода»',
      deckOnlyDesc: function (rounds) {
        return (
          'Телефон показывает ' +
          rounds +
          ' перемешанных карт вопросов, а команды и очки игроки отмечают прямо на своих планшетах.'
        );
      },
      startGameBtn: 'Начать игру',

      questionTitle: function (round, total) {
        return 'Вопрос ' + round + ' из ' + total;
      },
      questionReadAloud: 'Прочитайте вопрос вслух',
      questionTapToOpen: 'Нажмите на карту, чтобы открыть',
      flipCardBtn: 'Перевернуть карту',
      ctaPhoneAnswer: 'Ответить по очереди',
      ctaBoardsScoring: 'Все написали → Подсчёт',
      ctaBoardsNext: 'Следующий вопрос',
      ctaBoardsFinish: 'Завершить колоду',

      turnProgress: function (pos, total) {
        return 'Ход ' + pos + ' из ' + total;
      },
      passDeviceHeading: 'Передайте телефон игроку',
      yourCurrentTeam: function (score) {
        return 'Ваша текущая команда · ' + score + ' очк.';
      },
      passDevicePrivacyNote:
        'Убедитесь, что другие игроки не смотрят на экран, прежде чем выбрать ответ.',
      passDeviceReadyBtn: function (name) {
        return 'Я — ' + name;
      },

      playerAnswerSubtitle: function (pos, total, round, totalRounds) {
        return (
          'Игрок ' +
          pos +
          ' из ' +
          total +
          ' · Вопрос ' +
          round +
          '/' +
          totalRounds
        );
      },
      writeOneWordLabel: 'Впишите одно слово',
      yourWordPlaceholder: 'Ваше слово...',
      mashupAnswerLabel: 'Назовите ассоциацию к этой паре',
      mashupAnswerPlaceholder: 'Ваш ответ...',
      mashupNoDescriptorWarning: function (descriptor) {
        return 'Нельзя использовать слово «' + descriptor + '» в ответе';
      },
      saveAndPassBtn: 'Готово → Далее',
      saveAndRevealBtn: 'Открыть ответы',

      revealTitle: 'Ответы игроков',
      revealWinnerTitle: 'Победный ответ определён!',
      revealWinnerSub:
        'Игроки с этим ответом переходят или остаются в Зелёной команде',
      revealAllSameTitle: 'Единогласный ответ!',
      revealAllSameSub:
        'Все игроки побеждают и получают очки Зелёной команды',
      revealTieTitle: 'Ничья — побеждает только Зелёная!',
      revealTieSub:
        'Зелёные игроки с одним из лучших ответов получают +2, Оранжевые остаются Оранжевыми',
      revealAllDiffTitle: 'Все ответы разные!',
      revealAllDiffSub:
        'Победного ответа нет — все возвращаются в Оранжевую команду',
      mergeSelectTarget: 'Выберите второй ответ, чтобы объединить с выделенным',
      mergeHint:
        'Похожие ответы? Нажмите на два ответа по очереди, чтобы объединить их.',
      resetMergeAria: 'Сбросить объединение',
      applyScoringBtn: 'Начислить очки и команды',

      boardsScoringTitle: function (round, total) {
        return 'Подсчёт · Вопрос ' + round + '/' + total;
      },
      boardsScoringSub: 'Видна текущая сторона команды каждого игрока',
      tabByRules: 'По правилам',
      tabManual: 'Вручную (+ / −)',
      outcomeWinner: 'Победитель',
      outcomeTie: 'Ничья (Зелён.)',
      outcomeAllDiff: 'Все разные',
      manualHelper:
        'Меняйте очки кнопками − / + и нажимайте на команду, чтобы перевернуть',
      allDiffHelper:
        'Победного ответа нет — все перейдут в Оранжевую команду (0)',
      tieHelper:
        'Отметьте игроков с лидирующими ответами (очки получат только Зелёные!)',
      winnerHelper: 'Нажмите на игроков, которые дали победный ответ',
      previewToOrange: '→ Оранжевая · 0',
      previewStayGreen: '+2 · Остаётся Зелёной',
      previewJoinGreen: '+1 · В Зелёную!',
      scoreMinusAria: function (name) {
        return 'Уменьшить очки игрока ' + name;
      },
      scorePlusAria: function (name) {
        return 'Добавить очко игроку ' + name;
      },
      applyRoundScoresBtn: 'Применить очки раунда',
      showFinalResultsBtn: 'Показать итоги игры',
      nextQuestionBtn: function (next, total) {
        return 'Вопрос ' + next + ' из ' + total;
      },

      afterQuestionTitle: function (round, total) {
        return 'После вопроса ' + round + ' из ' + total;
      },
      teamsSummarySub: function (green, orange) {
        return 'Зелёная: ' + green + ' · Оранжевая: ' + orange;
      },
      roundResultsDefaultTitle: 'Итоги раунда',
      roundResultsAllSame: 'Все в Зелёной команде!',
      roundResultsTie: 'Ничья — очки только у Зелёной!',
      roundResultsAllDiff: 'Все ответы разные — все в Оранжевую',
      roundResultsWinningAnswer: function (answer) {
        return 'Победный ответ: ' + answer;
      },
      roundResultsEditSub: 'Править очки (+ / −) и сторону команды',
      roundResultsViewSub: 'Перевёрнутые жетоны команд и новые очки',
      editScoresToggle: '+ / −',
      showWinnerBtn: 'Показать победителя!',
      nextRoundCta: function (next, total) {
        return 'Следующий вопрос (' + next + '/' + total + ')';
      },

      finalTitle: 'Финал партии',
      finalSubtitle: function (rounds) {
        return 'Все ' + rounds + ' вопросов сыграны';
      },
      winnerSingular: 'Победитель игры',
      winnerPlural: 'Победители игры',
      deckFinishedTitle: 'Колода завершена!',
      deckFinishedSub:
        'Сравните очки на планшетах и поздравьте победителя!',
      backToMenuBtn: 'В меню',
      playAgainBtn: 'Ещё партия',
      finalTabStandings: 'Таблица',
      finalTabStats: 'Статистика',
      statRoundsPlayed: 'Раундов',
      statDoubleBonuses: 'Бонусов +2',
      statUnanimous: 'Единогласно',
      statTies: 'Ничьих',
      awardStreakTitle: 'Серия Зелёных',
      awardStreakValue: function (n) {
        return n + ' подряд';
      },
      awardGreenKingTitle: 'Лидер Зелёных',
      awardGreenKingValue: function (n) {
        return n + ' раунд.';
      },
      awardOrangeRebelTitle: 'Дух Оранжевых',
      awardOrangeRebelValue: function (n) {
        return n + ' раунд.';
      },
      awardFlipMasterTitle: 'Мастер переворотов',
      awardFlipMasterValue: function (n) {
        return n + ' смен';
      },
      statsEmptyNote:
        'Сыграйте раунды с подсчётом очков, чтобы открыть награды партии.',

      scoreboardTitle: 'Счёт и команды',
      scoreboardSub: function (round, total) {
        return (
          'Вопрос ' +
          round +
          ' из ' +
          total +
          ' · Нажмите на команду, чтобы перевернуть'
        );
      },
      maxTrackNote: 'Макс. трек в правилах: 29 очков',

      settingsModalTitle: 'Настройки и правила',
      tabPrefs: 'Параметры',
      tabRules: 'Правила',
      tabOffline: 'Офлайн',
      languageLabel: 'Язык приложения',
      languageDesc: 'Переключает весь интерфейс, правила и колоду карт',
      themeLabel: 'Оформление интерфейса',
      themeLight: 'Светлая',
      themeDark: 'Тёмная',
      themeSystem: 'Авто',
      soundLabel: 'Звуковые эффекты',
      soundDesc: 'Озвучка карт, команд и очков',
      hapticsLabel: 'Тактильная отдача',
      hapticsDesc: 'Вибрация при нажатиях и смене команды',
      wakeLockLabel: 'Не гасить экран',
      wakeLockActiveDesc: 'Экран удерживается включённым',
      wakeLockIdleDesc: 'Держать подсветку во время партии',
      wakeLockUnsupportedDesc: 'Не поддерживается этим браузером',

      rulesGoalTitle: 'Цель игры',
      rulesGoalBeforeOrange:
        'В игре 15 вопросов (по 5 каждого типа). Отвечайте так, как, по вашему мнению, ответит большинство. Все начинают в ',
      rulesGoalOrange: 'Оранжевой команде',
      rulesGoalBetween: ', но очки приносит только ',
      rulesGoalGreen: 'Зелёная команда',
      rulesGoalAfter:
        '! Побеждает игрок с наибольшим количеством очков после 15-го вопроса.',
      rulesCardTypesTitle: '3 типа карт вопросов',
      rulesBestOfThreeDesc: 'выберите один из трёх вариантов.',
      rulesThisOrThatDesc: 'выберите один из двух вариантов («или»).',
      rulesFillBlankDesc:
        'впишите одно слово в пропуск. В режиме на телефоне похожие по смыслу слова можно объединить касанием.',
      rulesMashupTitle: 'Смешанный режим (Medium Team Wins Everything)',
      rulesMashupDesc:
        'Официальный кроссовер! В каждом раунде объединяются карта Категории и слово-ассоциация. Игроки пишут слово или фразу, на которые наталкивает эта пара (само слово-ассоциацию писать нельзя). Подсчёт очков и смена команд работают по правилам «Зелёный — Цвет Победы».',
      rulesMashupExample:
        'Пример: «Каждый пират» + «птица» → Попугай или Капитан Джек Воробей!',
      rulesScoringTitle: 'Команды и очки',
      rulesJoinGreenLabel: 'Перейти в Зелёную (+1 очко):',
      rulesJoinGreenDesc: 'были в Оранжевой и дали победный ответ.',
      rulesStayGreenLabel: 'Остаться в Зелёной (+2 очка):',
      rulesStayGreenDesc: 'уже были в Зелёной и снова дали победный ответ.',
      rulesOrangeLabel: 'Оранжевая команда (0 очков):',
      rulesOrangeDesc:
        'ваш ответ не победил — переходите или остаётесь в Оранжевой.',
      rulesSpecialTitle: 'Особые случаи (Ничья и разные ответы)',
      rulesAllSameLabel: 'Все ответы одинаковые:',
      rulesAllSameDesc:
        'побеждают все (перешедшие +1, оставшиеся в Зелёной +2).',
      rulesAllDiffLabel: 'Все ответы разные (по 1 голосу):',
      rulesAllDiffDesc:
        'победного ответа нет — все возвращаются в Оранжевую команду (0 очков).',
      rulesTieLabel:
        'Ничья за популярный ответ (по 2+ голосов у нескольких вариантов):',
      rulesTiePrefix: 'побеждает ',
      rulesTieHighlight: 'ТОЛЬКО Зелёная команда!',
      rulesTieSuffix:
        ' Игроки Зелёной команды, выбравшие любой из лидирующих ответов, остаются в Зелёной (+2 очка). Игроки Оранжевой команды остаются в Оранжевой (0 очков).',

      networkOnline: 'Сеть доступна',
      networkOffline: 'Автономный режим (офлайн)',
      pwaInstalledBadge: 'Установлено',
      pwaInstallCta: 'Установить на устройство (офлайн)',
      iosInstallTitle: 'Установка на iPhone (Safari):',
      iosInstallStep1: '1. Нажмите кнопку «Поделиться» внизу Safari.',
      iosInstallStep2: '2. Выберите «На экран „Домой“».',
      iosInstallStep3:
        '3. Нажмите «Добавить» — игра заработает без интернета и на весь экран.',
      browserInstallHint:
        'Откройте меню браузера и выберите «Установить приложение» или «Добавить на главный экран», чтобы играть без интернета.',
      reinstallTitle: 'Обновление и переустановка кэша',
      reinstallDescPrefix: 'Очищает кэш и Service Worker ',
      reinstallDescBold: 'только этого приложения',
      reinstallDescSuffix:
        ' и перезагружает свежую версию. Текущая партия, очки и сохранения других ваших программ на GitHub Pages останутся в полной сохранности.',
      reinstallBtn: 'Переустановить приложение',
      reinstallPreserveBtn: 'Переустановить без потери сохранений',
      reinstallPreserveBadge: 'Сохранения защищены',
      reinstallBusyBtn: 'Обновляем приложение...',
      resetGamePrompt: 'Завершить текущую партию и очистить её прогресс?',
      resetGameBtn: 'Сбросить текущую игру',
      resetGameConfirmBtn: 'Да, сбросить',
    },

    en: {
      appTitle: 'Green Team Wins',
      appShortTitle: 'Green Team',
      brandTop: 'GREEN TEAM',
      brandBottom: 'WINS',
      homeTagline: '3–12 players · 15 questions · Match the majority',
      rulesBtn: 'Rules',
      installBtn: 'Install',
      settingsAria: 'Settings',
      resumeGameTitle: 'Resume Game',
      resumeGameSub: function (round, total, mode, variant) {
        return (
          'Question ' +
          round +
          ' of ' +
          total +
          ' · ' +
          (mode === 'phone' ? 'Full Phone' : 'With Boards') +
          (variant === 'mashup' ? ' · Mashup' : '')
        );
      },
      deleteSavedGameAria: 'Delete saved game',
      deleteSavedGameConfirm: 'Delete this saved game?',
      deleteBtn: 'Delete',
      modePhoneShort: 'Full Phone',
      modeBoardsShort: 'With Boards',
      chooseModeHeading: 'Choose Game Mode',
      modePhoneTitle: 'Play on One Phone',
      modePhoneDesc:
        'Pass the phone around, secret answers, automatic team flips & scoring',
      modeBoardsTitle: 'Play with Dry-Erase Boards',
      modeBoardsDesc:
        'Question cards on phone while players write on boards + optional score tracker',
      homeFooterNote: 'Progress saves automatically · Works fully offline',

      backAria: 'Back',
      homeAria: 'Main menu',
      switchLanguageAria: 'Switch language (EN / RU)',
      openScoreboardAria: 'Open scoreboard',
      scoresShortBtn: 'Scores',
      openSettingsAria: 'Settings & Rules',
      closeAria: 'Close',
      doneBtn: 'Done',
      cancelBtn: 'Cancel',
      pointsShort: 'pts',
      pointsCount: function (n) {
        return n + ' pts';
      },
      playerDefaultName: function (index) {
        return 'Player ' + index;
      },

      teamGreen: 'Green Team',
      teamOrange: 'Orange Team',
      teamToggleAria: function (teamName) {
        return 'Team: ' + teamName + '. Tap to flip.';
      },

      cardTypes: {
        BEST_OF_THREE: 'Best of Three',
        THIS_OR_THAT: 'This or That',
        FILL_IN_THE_BLANK: 'Fill in the Blank',
        MEDIUM_MASHUP: 'Medium Mashup',
      },
      cardOrWord: 'OR',
      fillBlankHint: 'Fill in the blank with one word',
      fillBlankSubhint: 'Try to match what most other players will write!',
      cardCoverCount: function (round, total) {
        return 'Card ' + round + ' of ' + total;
      },
      cardCoverOpen: 'Reveal Question',
      mashupCategoryLabel: 'CATEGORY',
      mashupDescriptorLabel: 'MEDIUM WORD',
      mashupCardHint: function (descriptor) {
        return (
          'Write a word or phrase inspired by this pair (do not use “' +
          descriptor +
          '”)'
        );
      },
      mashupSwapWordBtn: 'Swap Word',
      mashupShortLabel: 'Medium + Everything',
      replaceCardAria: 'Replace card with another of the same type',

      deckSettingsBtn: 'Deck Settings',
      deckSettingsTitle: 'Decks & Played Cards',
      deckSettingsSub:
        'Played cards are remembered and will not repeat until the whole deck is finished.',
      deckPlayedCount: function (used, total) {
        return 'Played ' + used + ' of ' + total;
      },
      deckRemainingCount: function (left) {
        return 'Left: ' + left;
      },
      deckCompletedBadge: 'All played',
      resetDeckBtn: 'Reset',
      resetAllDecksBtn: 'Reset All Decks',

      timerLabel: 'Question Timer',
      timerDesc: 'Optional countdown for discussion and answers',
      timerDurationLabel: 'Timer Duration',
      timerSecondsShort: function (sec) {
        return sec + 's';
      },
      timerToggleOnAria: 'Turn timer off',
      timerToggleOffAria: 'Turn timer on',
      timerPauseAria: 'Pause timer',
      timerResumeAria: 'Start timer',
      timerResetAria: 'Reset timer',
      timerTimeUp: 'Time’s up!',
      timerReady: 'Timer ready',

      undoRoundBtn: 'Undo Round',
      undoRoundAria: 'Undo last round',

      setupPhoneTitle: 'Play on One Phone',
      setupBoardsTitle: 'Play with Boards',
      setupSubtitle: function (rounds) {
        return 'Game Setup · ' + rounds + ' Cards';
      },
      variantHeading: 'Deck & Rules Variant',
      variantClassicTitle: 'Classic',
      variantClassicSub: function (rounds) {
        return '3 card types · ' + rounds + ' questions';
      },
      variantMashupTitle: 'Mashup',
      variantMashupSub: 'Medium Team Wins Everything',
      roundLengthLabel: 'Game length',
      roundLengthOption: function (rounds) {
        return rounds + ' cards';
      },
      trackScoresTitle: 'Track Scores & Teams on Phone',
      trackScoresDesc: 'Optional + / − score controls and team side indicators',
      playersHeading: function (count) {
        return 'Players (' + count + '/12)';
      },
      minPlayersNote: 'At least 3 players',
      playerNameAria: function (index) {
        return 'Player ' + index + ' name';
      },
      removePlayerAria: function (name) {
        return 'Remove player ' + name;
      },
      newPlayerPlaceholder: 'New player name...',
      addPlayerBtn: 'Add',
      deckOnlyTitle: 'Deck-Only Mode',
      deckOnlyDesc: function (rounds) {
        return (
          'Your phone deals ' +
          rounds +
          ' shuffled question cards while players track their teams and scores on physical boards.'
        );
      },
      startGameBtn: 'Start Game',

      questionTitle: function (round, total) {
        return 'Question ' + round + ' of ' + total;
      },
      questionReadAloud: 'Read the question aloud',
      questionTapToOpen: 'Tap the card to reveal it',
      flipCardBtn: 'Flip Card',
      ctaPhoneAnswer: 'Collect Secret Answers',
      ctaBoardsScoring: 'Everyone Ready → Score',
      ctaBoardsNext: 'Next Question',
      ctaBoardsFinish: 'Finish Deck',

      turnProgress: function (pos, total) {
        return 'Turn ' + pos + ' of ' + total;
      },
      passDeviceHeading: 'Pass the phone to',
      yourCurrentTeam: function (score) {
        return 'Your current team · ' + score + ' pts';
      },
      passDevicePrivacyNote:
        'Make sure other players are not looking before you choose your answer.',
      passDeviceReadyBtn: function (name) {
        return 'I am ' + name;
      },

      playerAnswerSubtitle: function (pos, total, round, totalRounds) {
        return (
          'Player ' +
          pos +
          ' of ' +
          total +
          ' · Question ' +
          round +
          '/' +
          totalRounds
        );
      },
      writeOneWordLabel: 'Write one word',
      yourWordPlaceholder: 'Your word...',
      mashupAnswerLabel: 'Write an association for this pair',
      mashupAnswerPlaceholder: 'Your answer...',
      mashupNoDescriptorWarning: function (descriptor) {
        return 'Do not use the word “' + descriptor + '” in your answer';
      },
      saveAndPassBtn: 'Done → Next',
      saveAndRevealBtn: 'Reveal Answers',

      revealTitle: 'Player Answers',
      revealWinnerTitle: 'Winning Answer Found!',
      revealWinnerSub:
        'Players who matched this answer join or stay on the Green Team',
      revealAllSameTitle: 'Unanimous Match!',
      revealAllSameSub:
        'Everyone wrote the same answer and scores Green Team points',
      revealTieTitle: 'Tie — Only Green Team Wins!',
      revealTieSub:
        'Green Team players with a tied top answer earn +2; Orange players stay Orange',
      revealAllDiffTitle: 'All Different Answers!',
      revealAllDiffSub: 'No winning answer — everyone moves to the Orange Team',
      mergeSelectTarget: 'Now tap the second answer to merge them together',
      mergeHint:
        'Similar answers? Tap two cards one after another to merge them.',
      resetMergeAria: 'Reset answer grouping',
      applyScoringBtn: 'Award Points & Update Teams',

      boardsScoringTitle: function (round, total) {
        return 'Scoring · Question ' + round + '/' + total;
      },
      boardsScoringSub: 'Each player’s current team side is clearly shown',
      tabByRules: 'By Rules',
      tabManual: 'Manual (+ / −)',
      outcomeWinner: 'Winner',
      outcomeTie: 'Tie (Green)',
      outcomeAllDiff: 'All Different',
      manualHelper:
        'Adjust scores with − / + and tap any team badge to flip it',
      allDiffHelper: 'No winning answer — everyone moves to Orange Team (0)',
      tieHelper:
        'Select players who matched a tied top answer (only Green Team scores!)',
      winnerHelper: 'Tap every player who wrote the winning answer',
      previewToOrange: '→ Orange · 0',
      previewStayGreen: '+2 · Stays Green',
      previewJoinGreen: '+1 · Joins Green!',
      scoreMinusAria: function (name) {
        return 'Decrease score for ' + name;
      },
      scorePlusAria: function (name) {
        return 'Increase score for ' + name;
      },
      applyRoundScoresBtn: 'Apply Round Scores',
      showFinalResultsBtn: 'Show Final Results',
      nextQuestionBtn: function (next, total) {
        return 'Question ' + next + ' of ' + total;
      },

      afterQuestionTitle: function (round, total) {
        return 'After Question ' + round + ' of ' + total;
      },
      teamsSummarySub: function (green, orange) {
        return 'Green: ' + green + ' · Orange: ' + orange;
      },
      roundResultsDefaultTitle: 'Round Results',
      roundResultsAllSame: 'Everyone is on Green Team!',
      roundResultsTie: 'Tie — Only Green Team Scored!',
      roundResultsAllDiff: 'All Different — Everyone to Orange',
      roundResultsWinningAnswer: function (answer) {
        return 'Winning answer: ' + answer;
      },
      roundResultsEditSub: 'Adjust scores (+ / −) or flip team side',
      roundResultsViewSub: 'Flipped team tokens and updated scores',
      editScoresToggle: '+ / −',
      showWinnerBtn: 'Reveal Winner!',
      nextRoundCta: function (next, total) {
        return 'Next Question (' + next + '/' + total + ')';
      },

      finalTitle: 'Final Results',
      finalSubtitle: function (rounds) {
        return 'All ' + rounds + ' questions completed';
      },
      winnerSingular: 'Game Winner',
      winnerPlural: 'Game Winners',
      deckFinishedTitle: 'Deck Complete!',
      deckFinishedSub:
        'Compare your dry-erase boards and celebrate the winner!',
      backToMenuBtn: 'Main Menu',
      playAgainBtn: 'Play Again',
      finalTabStandings: 'Standings',
      finalTabStats: 'Stats & Awards',
      statRoundsPlayed: 'Rounds',
      statDoubleBonuses: '+2 Bonuses',
      statUnanimous: 'Unanimous',
      statTies: 'Ties',
      awardStreakTitle: 'Green Streak',
      awardStreakValue: function (n) {
        return n + ' in a row';
      },
      awardGreenKingTitle: 'Green Leader',
      awardGreenKingValue: function (n) {
        return n + ' rounds';
      },
      awardOrangeRebelTitle: 'Orange Rebel',
      awardOrangeRebelValue: function (n) {
        return n + ' rounds';
      },
      awardFlipMasterTitle: 'Flip Master',
      awardFlipMasterValue: function (n) {
        return n + ' flips';
      },
      statsEmptyNote:
        'Score rounds with player tracking to unlock match awards.',

      scoreboardTitle: 'Scores & Teams',
      scoreboardSub: function (round, total) {
        return (
          'Question ' +
          round +
          ' of ' +
          total +
          ' · Tap a team badge to flip it'
        );
      },
      maxTrackNote: 'Official board score track max: 29 pts',

      settingsModalTitle: 'Settings & Rules',
      tabPrefs: 'Settings',
      tabRules: 'Rules',
      tabOffline: 'Offline',
      languageLabel: 'App Language',
      languageDesc: 'Translates the entire interface, rules, and question cards',
      themeLabel: 'Appearance',
      themeLight: 'Light',
      themeDark: 'Dark',
      themeSystem: 'Auto',
      soundLabel: 'Sound Effects',
      soundDesc: 'Audio feedback for cards, teams, and scores',
      hapticsLabel: 'Haptic Feedback',
      hapticsDesc: 'Vibration on taps and team flips',
      wakeLockLabel: 'Keep Screen Awake',
      wakeLockActiveDesc: 'Screen is staying awake',
      wakeLockIdleDesc: 'Prevent screen sleep during play',
      wakeLockUnsupportedDesc: 'Not supported by this browser',

      rulesGoalTitle: 'Goal of the Game',
      rulesGoalBeforeOrange:
        'A game lasts 15 questions (5 of each type). Answer the way you think most players will. Everyone starts on the ',
      rulesGoalOrange: 'Orange Team',
      rulesGoalBetween: ', but only the ',
      rulesGoalGreen: 'Green Team',
      rulesGoalAfter:
        ' scores points! The player with the most points after question 15 wins.',
      rulesCardTypesTitle: '3 Question Card Types',
      rulesBestOfThreeDesc: 'pick one of the three listed choices.',
      rulesThisOrThatDesc: 'choose between two options (“or”).',
      rulesFillBlankDesc:
        'fill in the blank with a single word. In Phone Mode you can tap two similar answers to merge them.',
      rulesMashupTitle: 'Mashup Mode (Medium Team Wins Everything)',
      rulesMashupDesc:
        'The official crossover! Each round pairs an Everything Ever Category with a Medium descriptor word. Players write any word or phrase suggested by the pair (without using the Medium word itself). Green Team Wins scoring and team flips apply every round.',
      rulesMashupExample:
        'Example: “Every Pirate” + “bird” → Parrot or Captain Jack Sparrow!',
      rulesScoringTitle: 'Teams & Scoring',
      rulesJoinGreenLabel: 'Join Green Team (+1 pt):',
      rulesJoinGreenDesc: 'were Orange and gave the winning answer.',
      rulesStayGreenLabel: 'Stay on Green Team (+2 pts):',
      rulesStayGreenDesc:
        'were already Green and gave the winning answer again.',
      rulesOrangeLabel: 'Orange Team (0 pts):',
      rulesOrangeDesc:
        'did not match the winning answer — move to or stay on Orange.',
      rulesSpecialTitle: 'Special Cases (Ties & All Different)',
      rulesAllSameLabel: 'Everyone matched:',
      rulesAllSameDesc:
        'all players win (joining Green +1 pt, staying Green +2 pts).',
      rulesAllDiffLabel: 'All answers different (1 vote each):',
      rulesAllDiffDesc:
        'no winning answer — everyone returns to the Orange Team (0 pts).',
      rulesTieLabel:
        'Tie for most popular (2+ answers tied with 2+ votes each):',
      rulesTiePrefix: '',
      rulesTieHighlight: 'ONLY THE GREEN TEAM WINS!',
      rulesTieSuffix:
        ' Green Team players who wrote any tied top answer stay Green (+2 pts). Orange Team players remain Orange (0 pts).',

      networkOnline: 'Online',
      networkOffline: 'Offline Mode',
      pwaInstalledBadge: 'Installed',
      pwaInstallCta: 'Install App (Works Offline)',
      iosInstallTitle: 'Install on iPhone (Safari):',
      iosInstallStep1: '1. Tap the Share button at the bottom of Safari.',
      iosInstallStep2: '2. Select “Add to Home Screen”.',
      iosInstallStep3:
        '3. Tap “Add” — the app will run full-screen and completely offline.',
      browserInstallHint:
        'Open your browser menu and choose “Install App” or “Add to Home Screen” to play offline.',
      reinstallTitle: 'Refresh & Reinstall App Cache',
      reinstallDescPrefix: 'Clears the cache and Service Worker for ',
      reinstallDescBold: 'this app only',
      reinstallDescSuffix:
        ' and loads the latest version. Your current game, scores, and other GitHub Pages apps remain completely safe.',
      reinstallBtn: 'Reinstall App',
      reinstallPreserveBtn: 'Reinstall Without Losing Saves',
      reinstallPreserveBadge: 'Saves protected',
      reinstallBusyBtn: 'Refreshing App...',
      resetGamePrompt: 'End the current game and clear its progress?',
      resetGameBtn: 'Reset Current Game',
      resetGameConfirmBtn: 'Yes, Reset',
    },
  };
})((window.GTW = window.GTW || {}));
