"""Room-bound English decks, private prompts, and no wins from the clock."""
from unittest import IsolatedAsyncioTestCase
from unittest.mock import patch

from core.hub import Room
from core.rounds import outcomes
from games import english_friends, english_quiz, english_words, get_factory
from games.base import GameError


class PartyLanguageTests(IsolatedAsyncioTestCase):
    def seat(self, key, n, lang="en", **options):
        room = Room("TEST", key, get_factory(key), options, content_lang=lang)
        self.addCleanup(room.cleanup)
        for i in range(n):
            room.add_player(f"Player {i+1}")
        return room

    def test_chinese_remains_default_and_language_is_shared(self):
        room = Room("TEST", "bombparty", get_factory("bombparty"))
        self.addCleanup(room.cleanup)
        self.assertEqual(room.content_lang, "zh")
        self.assertEqual(room.game.view(room.add_player("A").id)["alphabet"], "han")
        room = self.seat("bombparty", 2)
        for p in room.players:
            state = room.build_state(p.id)
            self.assertEqual(state["content_lang"], "en")
            self.assertEqual(state["game"]["alphabet"], "latin")

    async def test_only_custom_english_words_and_blank_drawing(self):
        room = self.seat("draw_guess", 3, custom_only=True,
                         custom_words="Snow Ball,SNOW-BALL,fire engine，中文")
        game = room.game
        game.start()
        artist, guesser, other = game.order
        self.assertCountEqual(game.view(artist)["word_choices"],
                              ["Snow Ball", "fire engine", "中文"])
        self.assertEqual(game.view(guesser)["word_choices"], [])
        self.assertNotIn("custom_words", game.view(guesser)["options"])
        game.handle_action(artist, "choose_word", {"word": "Snow Ball"})
        self.assertEqual(game.view(other)["word"], "")
        self.assertEqual(game.view(other)["hint"], "8 字母")
        game.handle_action(guesser, "guess", {"text": "sNow-ball!"})
        self.assertGreater(game.scores[guesser], 0)
        self.assertEqual(game.scores[artist], 0)
        self.assertEqual(game.view(other)["word"], "")
        self.assertEqual(game.view(guesser)["word"], "Snow Ball")
        game.options["custom_words"] = "snow ball,snowball,snow-ball"
        with self.assertRaises(GameError):
            game.start()

    async def test_relay_prompts_and_spectrum_privacy(self):
        room = self.seat("gartic", 3)
        game = room.game
        game.start()
        starts = game.view(room.host_id)["starters"]
        self.assertEqual(len(set(starts)), 8)
        self.assertTrue(set(starts) <= set(english_words.STARTERS))
        for p in room.players:
            game.handle_action(p.id, "submit", {"content": p.name})
        self.assertEqual(game.phase, "draw")
        for p in room.players:
            self.assertNotEqual(game.view(p.id)["prompt_item"]["content"], p.name)
        room = self.seat("wavelength", 2)
        game = room.game
        game.start()
        self.assertIn(game.prompt, english_words.SPECTRA)
        for p in room.players:
            state = game.view(p.id)
            self.assertEqual(state["target"] is not None, state["is_psychic"])
            self.assertEqual((state["left_label"], state["right_label"]),
                             tuple(game.prompt))

    async def test_wavelength_requires_an_explicit_pick_in_each_round(self):
        room = self.seat("wavelength", 2, risk=True)
        game = room.game
        for rounds in (4, 7, 10):
            game.set_options(room.host_id, {"rounds": rounds})
            self.assertEqual(game.view(room.host_id)["coop_goal"], 2 * rounds)
        game.start()
        for _ in range(2):
            writer = game._psychic_id()
            peer = next(p.id for p in room.players if p.id != writer)
            self.assertIsNone(game.tuner)
            game.handle_action(writer, "give_clue", {"clue": "Evening"})
            for value in (True, None, "50", 101, -1):
                with self.assertRaises(GameError):
                    game.handle_action(peer, "move_dial", {"value": value})
            game.handle_action(writer, "move_dial", {"value": 50})
            for risk in (True, False):
                with self.assertRaises(GameError):
                    game.handle_action(peer, "lock_guess", {"double": risk})
                self.assertFalse(game.doubled)
            game.handle_action(peer, "move_dial", {"value": 50})
            self.assertEqual(game.view(writer)["tuner"], peer)
            game.handle_action(peer, "lock_guess", {"expected": 50})
            self.assertEqual(game.phase, "reveal")
            game.handle_action(writer, "next_round", {})

    async def test_codenames_private_key_and_normalized_clue(self):
        game = self.seat("codenames", 2).game
        game.start()
        spy = game.spymasters["red"]
        actor = next(p.id for p in game.room.players if p.id != spy)
        deck = game.view(actor)["cards"]
        self.assertTrue(all(row["role"] == "hidden" for row in deck))
        self.assertTrue(all(row["word"] in english_words.AGENTS for row in deck))
        self.assertEqual(len({row["word"] for row in deck}), 25)
        for value in (deck[0]["word"].upper()+"!", "Try " + deck[0]["word"]):
            with self.assertRaises(GameError):
                game.handle_action(spy, "give_clue", {"word": value})

    def test_clue_checks_distinguish_words_and_substrings(self):
        for clue in ("Ice", "Try I-C-E.", "Have some ＩＣＥ!", "I C E"):
            self.assertTrue(english_words.mentions(clue, "ice"))
        self.assertTrue(english_words.mentions("one snow-ball!", "snow ball"))
        self.assertFalse(english_words.mentions("nice in summer", "ice"))
        self.assertFalse(english_words.mentions("steaming", "tea"))
        self.assertTrue(english_words.mentions("一把红雨伞", "雨伞"))

    async def test_code_intercept_only_reveals_own_words(self):
        room = self.seat("encrypto", 4)
        game = room.game
        game.start()
        previous = set(game.words[0]+game.words[1])
        self.assertTrue(previous <= set(english_words.CODES))
        for p in room.players:
            v = game.view(p.id)
            self.assertNotIn("all_words", v)
            self.assertEqual(v["words"], game.words[v["team"]])
            self.assertEqual("answer" in v, p.id == game.writer)
        with self.assertRaises(GameError):
            game.handle_action(game.writer, "signal", {
                "serial": game.serial,
                "clues": [game.words[0][0].upper(), "123", "456"]})
        self.assertEqual(game.partial[0], "")
        game.start()
        self.assertFalse(previous.intersection(game.words[0]+game.words[1]))

    async def test_quiz_normalizes_numeric_bluffs_and_hides_answers(self):
        room = self.seat("fibfinder", 3, rounds=8)
        game = room.game
        game.start()
        self.assertEqual(game._key("Forty-two"), game._key("0042"))
        self.assertEqual(game._key("NINE!"), game._key("９"))
        self.assertEqual(set(game.topic_of[q] for q, *_ in game.deck),
                         set(english_quiz.TOPICS))
        for cards in english_quiz.TOPICS.values():
            self.assertGreaterEqual(len(cards), 36)
            for question, *answers in cards:
                self.assertEqual(question.count("____"), 1)
                self.assertEqual(len(set(map(game._key, answers))), 3)
        for p in room.players:
            state = game.view(p.id)
            self.assertNotIn("truth", state)
            self.assertNotIn("spares", state)
            self.assertNotIn("choices", state)
        with self.assertRaises(GameError):
            game.handle_action(room.host_id, "lie", {"serial": game.serial,
                               "text": game.truth.upper() + "!"})
        for _ in range(5):
            game.start()
            self.assertEqual(len(game.deck), 8)

    def test_undercover_and_forbidden_actions_keep_secrets(self):
        for pack, pairs in english_friends.WORD_PACKS.items():
            game = self.seat("undercover", 4, pack=pack, blank="on").game
            game.start()
            state = game.view(game.room.host_id)["classic"]
            self.assertIn(set(game.croom["data"]["pair"]), [set(pair) for pair in pairs])
            self.assertTrue(all(not p.get("word") for p in state["players"]
                                if not p["is_me"]))
            speaker = state["speaker"]
            own = next(p for p in game.croom["players"] if p["id"] == speaker)
            with self.assertRaises(GameError):
                game.handle_action(speaker, "next_speaker", {
                    "round": 1, "speaker": speaker, "clue": own["word"].upper()})
        for pack, cards in english_friends.HEART_PACKS.items():
            room = self.seat("heart", 15, pack=pack)
            room.game.start()
            rows = room.game.view(room.host_id)["classic"]["players"]
            self.assertNotIn("card", rows[0])
            seen = {r["card"] for r in rows[1:]}
            self.assertEqual(len(seen), 14)
            self.assertTrue(seen <= set(cards))

    def test_truth_questions_and_private_sync_vote(self):
        for kind in ("truth", "dare"):
            room = self.seat("truth", 3, deck="warm")
            game = room.game
            game.start()
            game.handle_action(room.host_id, "spin", {})
            game.handle_action(room.host_id, "draw", {"kind": kind})
            self.assertIn(game.view(room.host_id)["classic"]["card"],
                          english_friends.ICE if kind == "truth" else english_friends.SPOKEN)
        room = self.seat("truth", 3, mode="sync")
        game = room.game
        game.start()
        game.handle_action(room.host_id, "spin", {})
        game.handle_action(room.host_id, "answer", {"choice": 0})
        peer = game.view(room.players[1].id)["classic"]["sync"]
        self.assertIn(tuple(peer["question"]), [tuple(x) for x in english_friends.SYNC_CARDS])
        self.assertIsNone(peer["mine"])
        self.assertIsNone(peer["result"])

    async def test_word_bomb_english_validation_and_chain(self):
        game = self.seat("bombparty", 2, mode="chain", strict=True, four=True).game
        game.start()
        self.assertGreaterEqual(game.view(game.order[0])["dictionary_size"], 600)
        for bad in ("x", "中文", "1234", "alpha", "a-bc"):
            with self.assertRaises(GameError):
                game.handle_action(game._cur_pid(), "submit", {"word": bad})
        used = set()
        for _ in range(50):
            word = game._answers(game.prompt_char)[0]
            game.handle_action(game._cur_pid(), "submit", {"word": word.upper()})
            self.assertEqual(word, game.last_word)
            self.assertNotIn(word, used)
            self.assertEqual(len(word), 4)
            used.add(word)
            self.assertTrue(game._answers(game.prompt_char))

    async def test_bot_and_player_share_a_dictionary(self):
        room = self.seat("bombparty", 1, strict=False)
        game = room.game
        self.assertFalse(game.view(room.host_id)["dictionary_locked"])
        bot = room.add_player("Bot", is_ai=True)
        self.assertTrue(game.view(room.host_id)["dictionary_locked"])
        with patch("games.bombparty.random.shuffle", lambda _: None):
            game.start()
        self.assertTrue(game.view(room.host_id)["options"]["strict"])
        with self.assertRaises(GameError):
            game.handle_action(room.host_id, "submit", {"word": game.prompt_char+"xxx"})
        with patch("games.bombparty.random.random", return_value=0):
            self.assertFalse(game._ai_stumbles(bot.id, []))
            game.tally[room.host_id] = 2
            self.assertTrue(game._ai_stumbles(bot.id, []))

    async def test_last_heart_needs_a_word(self):
        for lang in ("en", "zh"):
            room = self.seat("bombparty", 2, lang=lang, lives=1)
            game = room.game
            game.start()
            game._explode(game._cur_pid(), "timeout")
            last = game._cur_pid()
            self.assertTrue(game.view(last)["last_chance"])
            self.assertEqual(game.phase, "playing")
            game.handle_action(last, "submit", {"word": game._answers(game.prompt_char)[0]})
            self.assertEqual(game.winner["id"], last)
            self.assertTrue(outcomes(room))

    async def test_idle_clocks_cannot_award_a_win(self):
        for lang in ("en", "zh"):
            for key, number in (("bombparty", 2), ("encrypto", 4), ("fibfinder", 3)):
                with self.subTest(lang=lang, game=key):
                    room = self.seat(key, number, lang=lang, rounds=2, lives=1)
                    game = room.game
                    game.start()
                    for _ in range(40):
                        if game.phase == "ended":
                            break
                        if key == "bombparty":
                            game._explode(game._cur_pid(), "timeout")
                        elif game.phase == "encode":
                            game._transmit()
                        elif game.phase == "quip":
                            game._mix()
                        elif game.phase in ("listen", "fibvote"):
                            game._reveal()
                        else:
                            game._begin()
                    self.assertEqual(game.phase, "ended")
                    self.assertTrue(game.view(room.host_id)["no_contest"])
                    self.assertTrue(all(p.score == 0 for p in room.players))
                    self.assertEqual(outcomes(room), {})
                    game.start()
                    self.assertFalse(game.view(room.host_id)["no_contest"])
