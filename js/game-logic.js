(function (GTW) {
  'use strict';

  var CARDS_PER_TYPE = 5;
  var TOTAL_ROUNDS = CARDS_PER_TYPE * 3;

  function shuffle(list) {
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function pickFromPool(cards, count, usedIds) {
    var fresh = shuffle(
      cards.filter(function (c) {
        return !usedIds.has(c.id);
      }),
    );
    if (fresh.length >= count) {
      return fresh.slice(0, count);
    }
    var rest = shuffle(
      cards.filter(function (c) {
        return usedIds.has(c.id);
      }),
    );
    return fresh.concat(rest).slice(0, count);
  }

  function buildOfficialDeck(lang, usedMemory, variant, roundCount) {
    var v = variant || 'classic';
    var rc = roundCount || 15;
    if (v === 'mashup') {
      return GTW.deck.getMashupCardsByLanguage(
        lang,
        rc,
        usedMemory.MEDIUM_MASHUP,
      );
    }

    var all = GTW.deck.getCardsByLanguage(lang);
    var perType = Math.max(1, Math.round(rc / 3));

    var b3 = pickFromPool(
      all.filter(function (c) {
        return c.type === 'BEST_OF_THREE';
      }),
      perType,
      new Set(usedMemory.BEST_OF_THREE),
    );
    var tt = pickFromPool(
      all.filter(function (c) {
        return c.type === 'THIS_OR_THAT';
      }),
      perType,
      new Set(usedMemory.THIS_OR_THAT),
    );
    var fb = pickFromPool(
      all.filter(function (c) {
        return c.type === 'FILL_IN_THE_BLANK';
      }),
      perType,
      new Set(usedMemory.FILL_IN_THE_BLANK),
    );

    return shuffle(b3.concat(tt, fb));
  }

  function drawReplacementCardOfSameType(
    currentCard,
    deck,
    lang,
    usedMemory,
    skippedKeys,
  ) {
    if (currentCard.type === 'MEDIUM_MASHUP') {
      var excludedCats = new Set(skippedKeys);
      for (var i = 0; i < deck.length; i++) {
        if (deck[i].type === 'MEDIUM_MASHUP') {
          excludedCats.add(GTW.deck.extractMashupCategoryId(deck[i].id));
        }
      }
      return GTW.deck.pickReplacementMashupCard(
        lang,
        currentCard.id,
        usedMemory.MEDIUM_MASHUP,
        excludedCats,
      );
    }

    var sameTypeCards = GTW.deck
      .getCardsByLanguage(lang)
      .filter(function (c) {
        return c.type === currentCard.type;
      });
    var usedSet = new Set(usedMemory[currentCard.type]);
    var excludedIds = new Set(skippedKeys);
    for (var j = 0; j < deck.length; j++) {
      excludedIds.add(deck[j].id);
    }

    var unplayedAndFresh = sameTypeCards.filter(function (c) {
      return !usedSet.has(c.id) && !excludedIds.has(c.id);
    });
    if (unplayedAndFresh.length > 0) {
      return unplayedAndFresh[
        Math.floor(Math.random() * unplayedAndFresh.length)
      ];
    }

    var notInDeckOrSkipped = sameTypeCards.filter(function (c) {
      return !excludedIds.has(c.id);
    });
    if (notInDeckOrSkipped.length > 0) {
      return notInDeckOrSkipped[
        Math.floor(Math.random() * notInDeckOrSkipped.length)
      ];
    }

    var anyOther = sameTypeCards.filter(function (c) {
      return c.id !== currentCard.id;
    });
    if (anyOther.length > 0) {
      return anyOther[Math.floor(Math.random() * anyOther.length)];
    }
    return currentCard;
  }

  function markCardAsPlayed(memory, card) {
    if (!card) return memory;
    var key =
      card.type === 'MEDIUM_MASHUP'
        ? GTW.deck.extractMashupCategoryId(card.id)
        : card.id;
    var total = GTW.deck.getTotalCardCounts()[card.type];
    var existing = memory[card.type] || [];

    var next = Object.assign({}, memory);
    if (existing.length >= total) {
      next[card.type] = [key];
      return next;
    }
    if (existing.indexOf(key) !== -1) {
      return memory;
    }
    next[card.type] = existing.concat([key]);
    return next;
  }

  function replaceDeckCardsForLanguage(deck, targetLang, recentCardIds) {
    var recent = recentCardIds || [];
    if (!deck.length) return deck;
    var all = GTW.deck.getCardsByLanguage(targetLang);
    var mashupFallback = GTW.deck.getMashupCardsByLanguage(
      targetLang,
      deck.length || TOTAL_ROUNDS,
      recent,
    );
    var usedIds = new Set(recent);
    for (var i = 0; i < deck.length; i++) {
      usedIds.add(deck[i].id);
    }

    var pools = {
      BEST_OF_THREE: shuffle(
        all.filter(function (c) {
          return c.type === 'BEST_OF_THREE' && !usedIds.has(c.id);
        }),
      ).concat(
        shuffle(
          all.filter(function (c) {
            return c.type === 'BEST_OF_THREE' && usedIds.has(c.id);
          }),
        ),
      ),
      THIS_OR_THAT: shuffle(
        all.filter(function (c) {
          return c.type === 'THIS_OR_THAT' && !usedIds.has(c.id);
        }),
      ).concat(
        shuffle(
          all.filter(function (c) {
            return c.type === 'THIS_OR_THAT' && usedIds.has(c.id);
          }),
        ),
      ),
      FILL_IN_THE_BLANK: shuffle(
        all.filter(function (c) {
          return c.type === 'FILL_IN_THE_BLANK' && !usedIds.has(c.id);
        }),
      ).concat(
        shuffle(
          all.filter(function (c) {
            return c.type === 'FILL_IN_THE_BLANK' && usedIds.has(c.id);
          }),
        ),
      ),
      MEDIUM_MASHUP: mashupFallback,
    };

    var cursors = {
      BEST_OF_THREE: 0,
      THIS_OR_THAT: 0,
      FILL_IN_THE_BLANK: 0,
      MEDIUM_MASHUP: 0,
    };

    return deck.map(function (card) {
      var translated = GTW.deck.translateCardInPlace(card, targetLang);
      if (translated) return translated;

      var pool = pools[card.type];
      var nextCard = pool[cursors[card.type] % pool.length];
      cursors[card.type] += 1;
      return nextCard || card;
    });
  }

  function translateRoundAnswersForCard(
    answers,
    groups,
    summary,
    fromCard,
    toCard,
  ) {
    if (!fromCard || !toCard || fromCard.id !== toCard.id) {
      return {answers: answers, groups: groups, summary: summary};
    }

    var nextAnswers = {};
    Object.keys(answers).forEach(function (pid) {
      nextAnswers[pid] = GTW.deck.translateSelectedOption(
        answers[pid],
        fromCard,
        toCard,
      );
    });

    var nextGroups = groups.map(function (g) {
      return Object.assign({}, g, {
        label: GTW.deck.translateSelectedOption(g.label, fromCard, toCard),
      });
    });

    var nextSummary = null;
    if (summary) {
      var nextOutcomes = {};
      Object.keys(summary.playerOutcomes).forEach(function (pid) {
        var item = summary.playerOutcomes[pid];
        nextOutcomes[pid] = Object.assign({}, item, {
          answerText: item.answerText
            ? GTW.deck.translateSelectedOption(item.answerText, fromCard, toCard)
            : item.answerText,
        });
      });
      nextSummary = Object.assign({}, summary, {
        winningLabels: summary.winningLabels.map(function (lbl) {
          return GTW.deck.translateSelectedOption(lbl, fromCard, toCard);
        }),
        playerOutcomes: nextOutcomes,
      });
    }

    return {answers: nextAnswers, groups: nextGroups, summary: nextSummary};
  }

  function translateDefaultPlayerNames(players, targetLang) {
    var defaultPattern = /^(?:Игрок|Player)\s+(\d+)$/i;
    return players.map(function (p) {
      var match = p.name.trim().match(defaultPattern);
      if (!match) return p;
      var num = Number(match[1]);
      return Object.assign({}, p, {
        name: GTW.TRANSLATIONS[targetLang].playerDefaultName(num),
      });
    });
  }

  function getCardTypeLabel(type, lang) {
    return GTW.TRANSLATIONS[lang].cardTypes[type];
  }

  function normalizeAnswer(raw) {
    return String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[.,!?;:"'«»()\-—]+/g, '')
      .replace(/\s+/g, ' ');
  }

  function buildAnswerGroups(players, answers) {
    var map = new Map();

    for (var i = 0; i < players.length; i++) {
      var player = players[i];
      var raw = (answers[player.id] || '').trim();
      if (!raw) continue;
      var key = normalizeAnswer(raw) || raw.toLowerCase();
      var existing = map.get(key);
      if (existing) {
        existing.playerIds.push(player.id);
      } else {
        map.set(key, {
          id: 'grp-' + key + '-' + map.size,
          label: raw,
          normalizedKey: key,
          playerIds: [player.id],
        });
      }
    }

    return Array.from(map.values()).sort(function (a, b) {
      return b.playerIds.length - a.playerIds.length;
    });
  }

  function mergeAnswerGroups(groups, sourceId, targetId) {
    if (sourceId === targetId) return groups;
    var source = groups.find(function (g) {
      return g.id === sourceId;
    });
    var target = groups.find(function (g) {
      return g.id === targetId;
    });
    if (!source || !target) return groups;

    var combinedLabel =
      source.label.toLowerCase() === target.label.toLowerCase()
        ? target.label
        : target.label + ' / ' + source.label;

    var mergedIds = Array.from(
      new Set(target.playerIds.concat(source.playerIds)),
    );
    var merged = {
      id: target.id,
      label: combinedLabel,
      normalizedKey: target.normalizedKey,
      playerIds: mergedIds,
    };

    return groups
      .filter(function (g) {
        return g.id !== sourceId && g.id !== targetId;
      })
      .concat([merged])
      .sort(function (a, b) {
        return b.playerIds.length - a.playerIds.length;
      });
  }

  function evaluateAnswerGroups(groups) {
    var sorted = groups.slice().sort(function (a, b) {
      return b.playerIds.length - a.playerIds.length;
    });
    var maxVotes = sorted[0] ? sorted[0].playerIds.length : 0;

    if (maxVotes <= 1) {
      return {
        outcome: 'all_different',
        topGroupIds: [],
        winningLabels: [],
        maxVotes: maxVotes,
      };
    }

    var topGroups = sorted.filter(function (g) {
      return g.playerIds.length === maxVotes;
    });
    if (sorted.length === 1) {
      return {
        outcome: 'all_same',
        topGroupIds: [sorted[0].id],
        winningLabels: [sorted[0].label],
        maxVotes: maxVotes,
      };
    }

    if (topGroups.length === 1) {
      return {
        outcome: 'winner',
        topGroupIds: [topGroups[0].id],
        winningLabels: [topGroups[0].label],
        maxVotes: maxVotes,
      };
    }

    return {
      outcome: 'tie_green_only',
      topGroupIds: topGroups.map(function (g) {
        return g.id;
      }),
      winningLabels: topGroups.map(function (g) {
        return g.label;
      }),
      maxVotes: maxVotes,
    };
  }

  function applyPhoneRoundScoring(players, groups, answers, roundIndex) {
    var evaluation = evaluateAnswerGroups(groups);
    var topGroupSet = new Set(evaluation.topGroupIds);
    var matchedPlayerIds = new Set();

    for (var i = 0; i < groups.length; i++) {
      if (topGroupSet.has(groups[i].id)) {
        for (var j = 0; j < groups[i].playerIds.length; j++) {
          matchedPlayerIds.add(groups[i].playerIds[j]);
        }
      }
    }

    var playerOutcomes = {};

    var updatedPlayers = players.map(function (player) {
      var prevTeam = player.team;
      var isMatched = matchedPlayerIds.has(player.id);
      var newTeam = 'orange';
      var delta = 0;

      if (evaluation.outcome === 'all_different') {
        newTeam = 'orange';
        delta = 0;
      } else if (evaluation.outcome === 'tie_green_only') {
        if (isMatched && prevTeam === 'green') {
          newTeam = 'green';
          delta = 2;
        } else {
          newTeam = 'orange';
          delta = 0;
        }
      } else {
        if (isMatched) {
          newTeam = 'green';
          delta = prevTeam === 'green' ? 2 : 1;
        } else {
          newTeam = 'orange';
          delta = 0;
        }
      }

      playerOutcomes[player.id] = {
        prevTeam: prevTeam,
        newTeam: newTeam,
        delta: delta,
        answerText: answers[player.id],
      };

      return Object.assign({}, player, {
        prevTeam: prevTeam,
        team: newTeam,
        score: Math.max(0, player.score + delta),
        lastDelta: delta,
      });
    });

    return {
      updatedPlayers: updatedPlayers,
      summary: {
        roundIndex: roundIndex,
        outcome: evaluation.outcome,
        winningLabels: evaluation.winningLabels,
        playerOutcomes: playerOutcomes,
      },
    };
  }

  function applyBoardsRoundScoring(
    players,
    selectedWinnerIds,
    outcome,
    roundIndex,
  ) {
    var playerOutcomes = {};

    var updatedPlayers = players.map(function (player) {
      var prevTeam = player.team;
      var selected = selectedWinnerIds.has(player.id);
      var newTeam = 'orange';
      var delta = 0;

      if (outcome === 'all_different') {
        newTeam = 'orange';
        delta = 0;
      } else if (outcome === 'tie_green_only') {
        if (selected && prevTeam === 'green') {
          newTeam = 'green';
          delta = 2;
        } else {
          newTeam = 'orange';
          delta = 0;
        }
      } else {
        if (selected) {
          newTeam = 'green';
          delta = prevTeam === 'green' ? 2 : 1;
        } else {
          newTeam = 'orange';
          delta = 0;
        }
      }

      playerOutcomes[player.id] = {
        prevTeam: prevTeam,
        newTeam: newTeam,
        delta: delta,
      };

      return Object.assign({}, player, {
        prevTeam: prevTeam,
        team: newTeam,
        score: Math.max(0, player.score + delta),
        lastDelta: delta,
      });
    });

    return {
      updatedPlayers: updatedPlayers,
      summary: {
        roundIndex: roundIndex,
        outcome:
          outcome === 'winner' && selectedWinnerIds.size === players.length
            ? 'all_same'
            : outcome,
        winningLabels: [],
        playerOutcomes: playerOutcomes,
      },
    };
  }

  function createEmptyPlayerStats() {
    return {
      greenRounds: 0,
      orangeRounds: 0,
      currentGreenStreak: 0,
      bestGreenStreak: 0,
      doublePointRounds: 0,
      teamFlips: 0,
    };
  }

  function computeUpdatedStats(
    prevPlayerStats,
    prevMatchStats,
    updatedPlayers,
    summary,
  ) {
    var nextPlayerStats = Object.assign({}, prevPlayerStats);
    var greenAwardsThisRound = 0;
    var doubleBonusesThisRound = 0;

    for (var i = 0; i < updatedPlayers.length; i++) {
      var player = updatedPlayers[i];
      var prev = nextPlayerStats[player.id] || createEmptyPlayerStats();
      var outcome = summary.playerOutcomes[player.id];
      var newTeam = outcome ? outcome.newTeam : player.team;
      var prevTeam = outcome ? outcome.prevTeam : player.prevTeam;
      var delta = outcome ? outcome.delta : player.lastDelta;

      var isGreen = newTeam === 'green';
      var nextStreak = isGreen ? prev.currentGreenStreak + 1 : 0;
      if (isGreen) greenAwardsThisRound += 1;
      if (delta >= 2) doubleBonusesThisRound += 1;

      nextPlayerStats[player.id] = {
        greenRounds: prev.greenRounds + (isGreen ? 1 : 0),
        orangeRounds: prev.orangeRounds + (isGreen ? 0 : 1),
        currentGreenStreak: nextStreak,
        bestGreenStreak: Math.max(prev.bestGreenStreak, nextStreak),
        doublePointRounds: prev.doublePointRounds + (delta >= 2 ? 1 : 0),
        teamFlips: prev.teamFlips + (prevTeam !== newTeam ? 1 : 0),
      };
    }

    var nextMatchStats = {
      totalRoundsScored: prevMatchStats.totalRoundsScored + 1,
      totalGreenAwards: prevMatchStats.totalGreenAwards + greenAwardsThisRound,
      totalDoubleBonuses:
        prevMatchStats.totalDoubleBonuses + doubleBonusesThisRound,
      tieRounds:
        prevMatchStats.tieRounds + (summary.outcome === 'tie_green_only' ? 1 : 0),
      allSameRounds:
        prevMatchStats.allSameRounds + (summary.outcome === 'all_same' ? 1 : 0),
      allDiffRounds:
        prevMatchStats.allDiffRounds +
        (summary.outcome === 'all_different' ? 1 : 0),
    };

    return {playerStats: nextPlayerStats, matchStats: nextMatchStats};
  }

  function computeFinalAwards(players, playerStats) {
    if (!players.length) return [];
    var entries = players.map(function (p) {
      return {
        player: p,
        stats: playerStats[p.id] || createEmptyPlayerStats(),
      };
    });

    var awards = [];

    function pickBest(id, selector, minValue) {
      var minVal = minValue !== undefined ? minValue : 1;
      var bestVal = 0;
      for (var i = 0; i < entries.length; i++) {
        var v = selector(entries[i].stats);
        if (v > bestVal) bestVal = v;
      }
      if (bestVal < minVal) return;
      var winners = entries
        .filter(function (e) {
          return selector(e.stats) === bestVal;
        })
        .map(function (e) {
          return e.player.name;
        });
      awards.push({id: id, playerNames: winners, value: bestVal});
    }

    pickBest(
      'streak',
      function (s) {
        return s.bestGreenStreak;
      },
      2,
    );
    pickBest(
      'greenKing',
      function (s) {
        return s.greenRounds;
      },
      1,
    );
    pickBest(
      'orangeRebel',
      function (s) {
        return s.orangeRounds;
      },
      1,
    );
    pickBest(
      'flipMaster',
      function (s) {
        return s.teamFlips;
      },
      2,
    );

    return awards;
  }

  function getSortedStandings(players, lang) {
    var l = lang || 'ru';
    return players.slice().sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.team !== b.team) return a.team === 'green' ? -1 : 1;
      return a.name.localeCompare(b.name, l);
    });
  }

  function createDefaultPlayers(count, lang) {
    var n = count || 4;
    var l = lang || 'ru';
    var now = Date.now();
    var list = [];
    for (var i = 0; i < n; i++) {
      list.push({
        id: 'p-' + (i + 1) + '-' + now,
        name: GTW.TRANSLATIONS[l].playerDefaultName(i + 1),
        team: 'orange',
        score: 0,
        prevTeam: 'orange',
        lastDelta: 0,
      });
    }
    return list;
  }

  GTW.logic = {
    CARDS_PER_TYPE: CARDS_PER_TYPE,
    TOTAL_ROUNDS: TOTAL_ROUNDS,
    buildOfficialDeck: buildOfficialDeck,
    drawReplacementCardOfSameType: drawReplacementCardOfSameType,
    markCardAsPlayed: markCardAsPlayed,
    replaceDeckCardsForLanguage: replaceDeckCardsForLanguage,
    translateRoundAnswersForCard: translateRoundAnswersForCard,
    translateDefaultPlayerNames: translateDefaultPlayerNames,
    getCardTypeLabel: getCardTypeLabel,
    normalizeAnswer: normalizeAnswer,
    buildAnswerGroups: buildAnswerGroups,
    mergeAnswerGroups: mergeAnswerGroups,
    evaluateAnswerGroups: evaluateAnswerGroups,
    applyPhoneRoundScoring: applyPhoneRoundScoring,
    applyBoardsRoundScoring: applyBoardsRoundScoring,
    createEmptyPlayerStats: createEmptyPlayerStats,
    computeUpdatedStats: computeUpdatedStats,
    computeFinalAwards: computeFinalAwards,
    getSortedStandings: getSortedStandings,
    createDefaultPlayers: createDefaultPlayers,
  };
})((window.GTW = window.GTW || {}));
