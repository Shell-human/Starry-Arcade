/* One concise answer to each question: What wins? What can I do? What helps? */
window.EnglishHelp = Object.freeze({
  uno: [
    'Empty your hand first. In a points match, the winner scores the cards left in everyone else’s hands.',
    'Play a card that matches the color, number or symbol. If you draw, you can only play the new card or pass.',
    'Call UNO as you go from two cards to one. Catch rivals who forget. Hold a card for a closer look. Check the house rules for stacking and +4 challenges.'],
  doudizhu: [
    'The top bidder takes the three extra cards and plays alone. If either farmer goes out first, both farmers win.',
    'Tap or drag across your hand to select a play. Beat the last play with a higher combination of the same type or pass.',
    'Track the jokers and the ranks that could still make a bomb. Occasional hints are fine. Letting the computer make most decisions makes the win assisted.'],
  poker: [
    'Win the pot with the best five cards from your two private cards and the five community cards, or by getting everyone else to fold.',
    'Check, call, raise or fold on your turn. Chips have no cash value.',
    'Tap your cards to hide or reveal them. Review up to six recent hands. Replays leave out private cards.'],
  blackjack: [
    'Get closer to 21 than the dealer without going over. Each hand competes against the dealer.',
    'Bet play chips, then hit or stand. Face cards count as 10 and an ace counts as 1 or 11. Tap the total above your hand to try the calculator.',
    'The dealer stands at 17. You can split equal values. Split aces get one card each. A 21 after splitting counts as a regular 21.'],
  minesweeper: [
    'Reveal every safe square. Clear the board together or beat the clock.',
    'Tap to dig. Right-click, hold or use flag mode to mark a mine. Each number counts mines in the eight surrounding squares.',
    'Start with low numbers at corners and edges. Check your flags before opening neighboring squares. Contribute to the board to share the win.'],
  gomoku: [
    'Get five stones in a row horizontally, vertically or diagonally on a 15 × 15 board.',
    'Black starts. Press and drag to aim at an intersection. Release to place a stone. The red mark shows the last move.',
    'Check for an immediate threat first. Three stones with room at both ends are more dangerous than three against an edge.'],
  xiangqi: [
    'Red moves first. Win by checkmating the opposing general or leaving your opponent without a legal move.',
    'Select a piece, then its destination. The two generals may never face each other directly along an open file.',
    'Watch for blocked horses and screens in front of cannons. Replay the moves afterward to find any missed checks.'],
  connect4: [
    'Connect four discs horizontally, vertically or diagonally.',
    'Tap a column. Your disc falls to the lowest empty slot. Choose a different column if it is full.',
    'The center gives you more diagonals. Before dropping a disc, check whether the space above it would give your rival four.'],
  othello: [
    'Have more discs on the board when neither player can move.',
    'Place a disc to trap an unbroken line of opposing discs between two of yours. All trapped discs flip, even on diagonals.',
    'Corners can never be flipped. Keep them away from your opponent, even if that means flipping fewer discs now.'],
  battleship: [
    'Sink all five enemy ships first on a 10 × 10 grid.',
    'Drag to place a ship. Confirm your fleet, then fire on the opposing radar. A hit earns another shot. Use arrows to aim, R to rotate and Enter to confirm.',
    'Search in a checkerboard pattern. After a hit, try the adjacent squares until you find the ship’s direction.'],
  draw_guess: [
    'Take turns drawing. Faster correct guesses score more, and the artist can score too.',
    'The artist picks a word and draws it. Everyone else types a guess and presses Enter or taps the guess button.',
    'Start with a distinctive outline, then add details. Draw a clue without writing the answer.'],
  gartic: [
    'Pass a story around by alternating sketches and captions. Open the album together to see where it changed.',
    'Look only at the page you receive. Draw a sentence or describe a drawing in one sentence, then submit.',
    'Start with a specific character doing something unexpected. That gives the next artist more to work with.'],
  codenames: [
    'Find all your team’s words while avoiding the assassin. Play cooperatively with two or three players, or split into teams with four or more.',
    'The clue giver sees the key and gives a clue plus a number. Teammates use it to reveal words.',
    'Look for a connection between multiple cards. End the turn if the next guess could be the assassin.'],
  bombparty: [
    'Pass the bomb with a valid word before time runs out. Keep the last life to win.',
    'In English rooms, use 2–12 letters. Include the prompt or start with the previous ending in chain mode. Chinese rooms use 2–8 Chinese characters. No repeats.',
    'Plan a backup while the others play. Four-letter mode restricts length. In free play, challenge a questionable word when prompted.'],
  wavelength: [
    'Move the dial close to the hidden target. The closer you get to the center, the more points you earn.',
    'The clue giver sees both extremes and the secret position. Discuss the clue with your team, tap or drag the pointer and lock it in.',
    'Average 2 points per round for a team success in co-op. Save a double chance for a round your team feels good about.'],
  tetris: [
    'Fill lines to clear them. Beat your solo score or survive the other players in Classic. Sprint to the line goal or dig through the gray rock.',
    'Tap to rotate and drag to move. Use arrows to move or turn, Z to rotate left, Space to drop and C to hold. P pauses a solo game.',
    'In battle, tap a target. Combos and multi-line clears cancel incoming rows before attacking. The daily sequence lets you practice the same start.'],
  bomberman: [
    'Survive, rescue trapped teammates by touch or race to 8 points. The host can pick a map or shuffle through nine arenas.',
    'Swipe, use the joystick or move with WASD or arrows. Space drops a bomb. E uses your skill. Crates and pickups give XP. Tap Throw to aim, then drop a bomb to throw it.',
    'You can step off a bomb once. After that it blocks the tile. Find an escape before trapping a rival. Shields block blasts but the closing ring still hurts.'],
  snake: [
    'Eat orbs, cut off rivals for 80 points, catch a star for 100 or deliver pearls to a moving shell. Highest score at the buzzer wins.',
    'Turn after each spawn to start scoring. Use the mouse, arrows, joystick or drag on the field. Hold click, Space or Boost to speed up.',
    'Refuel at 12 segments. Cut across a rival’s path and avoid head-on crashes. A crash costs 30% of your score in Classic and Star Chase, or just your cargo in Pearl Run.'],
  tank: [
    'Hit the kill target or earn 60 points in the hill or relay modes. Deliver the core to any lit station. Each match lasts up to three minutes.',
    'Drive with WASD or arrows, aim with the mouse and hold click or Space to fire. On touch, use the left stick to drive and the right one to shoot, or hold a target.',
    'Grass hides you until you shoot or carry the core. Hammer shots can pierce a crate and bounce twice. Move clear when a red line warns of a rebound.'],
  artillery: [
    'Take turns firing at opponents or blasting away the ground beneath them. In 2v2 and 3v3, matching colors are allies. Friendly fire counts.',
    'Drag to aim, then fine-tune with + and −. Fire now or hold and release to charge. A and D move, W and S adjust elevation, Space charges and Esc cancels.',
    'The wind reverses above the dashed line on Aurora Ridge. Water costs 16 HP at Tide Harbor. After 16 rounds, HP decides the winner, then damage.'],
  avalon: [
    'Good must complete three quests and protect Merlin. Evil can sabotage three quests or identify Merlin at the end.',
    'Check your role privately. The leader proposes a team, everyone votes and the approved team carries out the quest in secret.',
    'Compare team proposals with the votes they received. If you have special information, give your team clues without revealing its source.'],
  werewolf: [
    'The village hunts the wolves. Wolves try to stay hidden, act at night and steer the daytime vote.',
    'Check your role on your own screen. Follow the night prompts, then talk and vote when day breaks.',
    'Track each day’s votes. A shift in someone’s loyalties often tells you more than a single accusation.'],
  undercover: [
    'Most players share a word. The undercover player has a related word. Spot the difference from everyone’s descriptions.',
    'Read your word privately. Take turns describing it without saying it aloud. Vote for the person whose clues do not fit.',
    'Describe a use or a setting. Give enough detail to earn trust while keeping the word hard to guess.'],
  heart: [
    'Avoid triggering your own hidden rule while tempting friends into breaking theirs.',
    'You can read everyone else’s cards. Use the conversation to lead a friend toward the forbidden word or action.',
    'Record a trigger only after it happens. Keep screens private so no one sees their own card.'],
  truth: [
    'Take turns with questions or dares, or use an anonymous poll to compare choices.',
    'Choose a truth or a dare when prompted. Read it out, respond or complete the challenge, then pass the turn.',
    'Agree on boundaries first. Anyone can ask the group to switch a question that feels uncomfortable.'],
  score: [
    'Let the host keep score across rounds. Set whether the highest or lowest total wins.',
    'The host picks a player and adds or subtracts points. Rankings update on every device.',
    'For penalty points, choose lowest score first. Check the round history together if a total looks off.'],
  tools: [
    'Roll dice, flip coins, draw names, spin a wheel, split into teams or time turns on one device.',
    'Enter one option per line for names and wheel choices. For dice, choose how many and tap to roll.',
    'Turn on no repeats to call everyone once. Editing the names resets the draw pool.'],
  webracing: [
    'Race forward or in reverse. Reach the line first, collect the most stars in 60 seconds or survive elimination.',
    'The camera faces the road ahead. Steer with your left hand and accelerate with your right. A / D steer, W or Space accelerates, S brakes or reverses. C toggles corner cues.',
    'Ease off before a bend, then accelerate on exit. Draft behind another car. R brings you to a stop. Release the gas before restarting. Resets and falls invalidate fastest laps.'],
  mahjong: [
    'Play a four-player Sichuan game. Discard your missing suit and form four sets plus a pair, or seven pairs.',
    'Select three tiles of one suit to exchange, then choose your missing suit. Pick a tile and discard it. Quick discard allows a second tap on the same tile.',
    'Check the exchange suggestion when you are unsure. Tap a seat to inspect its discards and see which suits are running out.'],
  drones: [
    'Each uncontested relay gives 1 point per second. Reach 75 points or destroy every enemy HQ. In elimination, only the HQs matter.',
    'Tap open terrain to advance or an enemy to focus fire. Drag to pan, pinch or scroll to zoom and box-select to split your force. Tap queue items for a refund.',
    'Infantry captures faster. Tap letters for relays and the gold diamond for supplies. Scouts and radar reveal fog. Air drops need visible open land.'],
  billiards: [
    'Pocket the target balls. Start with two of three, or choose 8-ball, 9-ball, six-red snooker or practice.',
    'Tap to aim, swipe the ruler for precision and adjust the power slider. Use the cue ball dial for spin. Drag sideways in cue view to turn.',
    'Yellow predicts the target path and blue predicts cue ball deflection. In pool, a missed pot needs a rail after legal contact. In practice you can undo a shot or ask for a hint.'],
  guandan: [
    'Your partner sits opposite you. Go out early and help your team climb through the ranks and past aces.',
    'Tap or drag across cards to select them. Beat the same type with a higher play. Bombs can beat other combinations.',
    'The heart of the current rank can stand for any non-joker. If your partner is winning, save your strongest cards for regaining the lead.'],
  encrypto: [
    'Help teammates read your code while working out which numbers the opposing team’s clues refer to.',
    'The sender gives three clues in the secret order. Teammates match them to four words. The other team tries to intercept.',
    'Compare past clues for the same number. Find a fresh connection that your teammates can recognize before your rivals do.'],
  webtennis: [
    'In a match, earn at least four points and lead by two. Rally mode gives you 60 seconds to build a streak of legal returns and reach the shared target.',
    'Hold to serve or tap twice. Move into position using the white arrow, then hold to charge and aim. Space swings, K lobs and C toggles positioning cues.',
    'From the left, hit right. From below, hit up. Let a serve bounce before returning it. Yellow marks the incoming bounce and cyan shows your aim.'],
  websoccer: [
    'Score the most goals, win with a golden goal or take three penalties each. A tied shootout continues for up to eight rounds.',
    'Attack to the right from the left side, or up from below. Tap to pass, hold to shoot and tackle without possession. Space passes or shoots, K plays through or switches players and V changes view.',
    'For penalties, aim left or right. Space aims low and K aims high. Release in the green. Use the same keys to choose your save height in goal.'],
  hex: [
    'Connect the two edges of your color. Check the colored sides after rotating your screen.',
    'Red starts. Place a stone on an empty hexagon. With the swap rule enabled, the second player can switch sides after the opening move.',
    'Two stones sharing two empty neighbors form a bridge. If your rival blocks one path, you can usually take the other.'],
  icepop: [
    'Match three or more bubbles of a color. Clear the board first, survive the battle or free three stars by popping or dropping their bubbles.',
    'Drag to aim and release to fire. Tap the spare to swap. In precision mode, press Shoot when ready. Pop or drop 12 bubbles to charge a color-changing prism.',
    'Five straight misses lower the ceiling. Big pops and combos cancel pressure first and send the rest to rivals. Each six points of pressure drops another row after a shot.'],
  fibfinder: [
    'Find the true answer and persuade other players to pick your bluff.',
    'Write a plausible answer to the prompt. Once the answers are shuffled, choose the one you think is true.',
    'Small, ordinary details make a bluff convincing. At the reveal, check who fell for yours.'],
  pitparty: [
    'Race on seven tracks with friends and bots, or challenge your best lap in a solo time trial.',
    'Hold Gas. Slide onto Drift through a bend, then back to Gas after one bar. Use arrows or WASD, hold Shift in a turn and release to boost. Space uses an item. R resets. Hold Brake to reverse.',
    'Auto gas lasts one race. You still have to steer. Trials are one lap with no items. Your local ghost shows a past run and cannot hit you.'],
  chess: [
    'White starts. Win by checking the enemy king with no legal escape.',
    'Select a piece and tap a legal destination. When a pawn reaches the last rank, choose a promotion.',
    'Control the center and bring out knights and bishops early. Castle when it is safe and legal to get your king out of danger.'],
  magic: [
    'Deduce the spell stones hidden from you and be the first to reach floor eight.',
    'Look at visible stones and call a number you might hold. On a hit, call the same number or higher, or stop and refill.',
    'Larger numbers have more copies. Rule out numbers already fully visible. Use the stone tracker to test a two-spell combo. Red frames show who would be hit.'],
  island: [
    'Build roads, found settlements and upgrade cities to reach the point target set by your table.',
    'Place two settlements with adjacent roads in turn order. On your turn, roll for resources, then trade or build.',
    'Preview production before choosing a site. Your second settlement immediately earns resources from its neighboring terrain.'],
  gems: [
    'Buy development cards and attract nobles for prestige. Once someone reaches the target, finish the round. Highest prestige wins.',
    'Take gems, reserve a card or buy one. Take three different colors or two of one color if its supply has at least four.',
    'Track a card to highlight the gems you still need. Only you see the marker. Another player can still buy the card.']
});
if (window.Playbook) {
  const text = {};
  for (const [key, lines] of Object.entries(EnglishHelp)) {
    const entry = Playbook[key];
    if (entry) lines.forEach((line, i) => { text[entry[i+1]] = line; });
  }
  ArcadeLang.add('common',text);
}
