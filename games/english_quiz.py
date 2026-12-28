"""Original English Bluff Quiz decks. The last two fields are spare decoys."""


def _cards(data):
    return [line.split("|") for line in data.strip().splitlines()]


TOPICS = {
    "classic": _cards("""
A compass points to magnetic ____.|north|east|west
A rainbow's outermost band is ____.|red|violet|green
The planet closest to the Sun is ____.|Mercury|Venus|Mars
The Earth's natural satellite is the ____.|Moon|Sun|North Star
A young horse is called a ____.|foal|cub|fawn
The organ that pumps blood around the body is the ____.|heart|kidney|lung
Ice is water in its ____ state.|solid|liquid|gaseous
An hourglass measures the passage of ____.|time|air|light
The currency of Japan is the ____.|yen|won|peso
In a leap year February has ____ days.|29|28|30
Of the seven continents the largest by area is ____.|Asia|Africa|Europe
The largest ocean on Earth is the ____.|Pacific|Atlantic|Indian
The country shaped like a boot on a map of Europe is ____.|Italy|Greece|Spain
The city of Paris stands on the river ____.|Seine|Rhine|Danube
A striped pedestrian crossing is also called a ____ crossing.|zebra|panda|skunk
The color you get by mixing blue and yellow paint is ____.|green|orange|purple
A group of lions is called a ____.|pride|flock|swarm
A tree that loses its leaves every autumn is called ____.|deciduous|evergreen|aquatic
Most of the air we breathe is ____.|nitrogen|oxygen|carbon dioxide
A standard violin has ____ strings.|4|5|6
A standard guitar has ____ strings.|6|4|8
An insect has ____ legs.|6|8|10
A spider has ____ legs.|8|6|10
The capital of Canada is ____.|Ottawa|Toronto|Vancouver
The capital of Australia is ____.|Canberra|Sydney|Melbourne
The red traffic light tells drivers to ____.|stop|go|turn
Bread rises as yeast releases ____.|carbon dioxide|oxygen|hydrogen
The main ingredient in traditional guacamole is ____.|avocado|cucumber|tomato
A seed from a cacao pod is commonly called a cocoa ____.|bean|nut|berry
A baby goat is a ____.|kid|lamb|calf
The instrument used to measure temperature is a ____.|thermometer|barometer|compass
The shape of a full moon in the sky looks like a ____.|circle|triangle|crescent
The star at the center of our solar system is the ____.|Sun|Moon|North Star
Bees make honey from flower ____.|nectar|petals|seeds
A caterpillar turns into a butterfly through ____.|metamorphosis|migration|hibernation
When water vapor becomes liquid the process is called ____.|condensation|evaporation|freezing
"""),
    "word": _cards("""
Remove the first letter of PLANE to get ____.|lane|plan|pane
Remove the last letter of PLANT to get ____.|plan|pant|plant
Add one letter before EAT to make a warm temperature word, ____.|heat|seat|beat
The plural of MOUSE is ____.|mice|mouses|mouse
Rearrange LISTEN into a word meaning quiet, ____.|silent|tinsel|stone
A word that reads the same backward is a ____.|palindrome|synonym|homophone
The opposite of ancient is ____.|modern|distant|broken
Two words with opposite meanings are ____.|antonyms|synonyms|verbs
The English word for the day before today is ____.|yesterday|tomorrow|tonight
The past tense of teach is ____.|taught|teached|thought
The plural of child is ____.|children|childs|childes
Rearrange EARTH into the name of an organ, ____.|heart|earth|hearth
Add a letter to the front of EAR to make an animal, ____.|bear|pear|wear
A person who writes books is an ____.|author|actor|editor
The letter halfway between G and K in the alphabet is ____.|I|H|J
A book that lists word meanings is called a ____.|dictionary|diary|novel
A word used in place of a noun is a ____.|pronoun|verb|prefix
Change the first letter of CAT to make something worn on the head, ____.|hat|bat|mat
The first letter of the last month of the year is ____.|D|N|J
A single word for two weeks is ____.|fortnight|decade|quarter
The opposite of borrow is ____.|lend|spend|keep
The plural of tooth is ____.|teeth|tooths|teeths
The missing word in the phrase 'once in a blue ____' is a sky object.|moon|star|cloud
The silent letter at the start of KNIFE is ____.|K|N|F
The word DESK has ____ vowels.|1|2|3
The word BALLOON has ____ letters.|7|6|8
The first six letters of BUTTERFLY spell ____.|butter|better|battle
The opposite direction from east is ____.|west|north|south
A person who travels on foot is a ____.|pedestrian|pilot|cyclist
Rearrange RACE into a word meaning concern, ____.|care|acre|cart
The letter immediately before Q is ____.|P|R|O
A story about a person's life written by that person is an ____.|autobiography|atlas|anthology
Add one letter to the end of CAR to make a paper greeting, ____.|card|cart|care
Drop the first letter of TRAIN and you have a type of weather, ____.|rain|train|hail
The opposite of whisper is ____.|shout|listen|mumble
The first three letters of SUNFLOWER name the ____.|sun|sea|sky
"""),
    "puzzle": _cards("""
There are four ducks and three cats. Together they have ____ legs.|20|14|24
The next number after 3, 6, 12, 24 when doubling is ____.|48|36|42
A cube has ____ edges.|12|6|8
A cube has ____ corners.|8|6|12
If today is Tuesday, in ten days it will be ____.|Friday|Thursday|Saturday
The minute hand moves ____ degrees in ten minutes.|60|30|90
Half of a quarter of 80 is ____.|10|20|5
A triangle has two 45-degree angles. The third is ____ degrees.|90|45|180
A square with a side length of 6 cm has a perimeter of ____ cm.|24|36|12
A rectangle 7 units by 4 units has an area of ____ square units.|28|22|14
A 30-minute journey starting at 8:45 ends at ____.|9:15|9:05|9:25
A dozen eggs minus three pairs leaves ____ eggs.|6|9|4
From 1 through 20 there are ____ even numbers.|10|9|11
In a race, passing the runner who is second puts you in ____ place.|second|first|third
Four friends shake hands once with each other, for ____ handshakes.|6|4|12
A seven-day week has ____ hours.|168|144|180
A leap year has ____ days.|366|365|364
A box contains only red and blue socks. In the dark, ____ socks guarantee a pair of one color.|3|2|4
A flight starts at noon and lasts 150 minutes. It lands at ____ PM in the same time zone.|2:30|1:50|3:00
Fold a sheet in half three times to get ____ layers.|8|6|12
A right angle is ____ degrees.|90|45|180
In a bag of 5 red and 3 blue balls, ____ balls are not red.|3|5|8
If three cookies cost 9 coins, five at the same price each cost ____ coins.|15|12|18
A hexagon has ____ sides.|6|5|8
Twenty minutes is ____ of an hour.|one third|one half|one quarter
On a 12-hour clock, three hours after 11 AM is ____ PM.|2|1|3
Two meters plus 15 centimeters totals ____ centimeters.|215|35|205
A straight cut through a circular pizza can divide it into at most ____ pieces.|2|3|4
The number immediately before one thousand is ____.|999|990|998
A week from the day after Sunday is a ____.|Monday|Sunday|Tuesday
A 9-by-9 grid contains ____ small squares of size 1 by 1.|81|72|90
If one cat weighs 4 kg and a dog weighs twice as much, together they weigh ____ kg.|12|8|16
Five bicycles and two tricycles have a total of ____ wheels.|16|14|18
An hour and a half contains ____ minutes.|90|75|100
A number times itself is 49. The positive number is ____.|7|6|8
Of 12 slices, three quarters equals ____ slices.|9|8|6
"""),
    "table": _cards("""
A standard chessboard has ____ squares.|64|81|100
At the start of chess, each side has ____ pawns.|8|6|10
A knight in chess moves in the shape of the letter ____.|L|T|V
A chess bishop travels along ____.|diagonals|rows|columns
At the start of chess each player has ____ pieces in total.|16|12|20
The last rank from the starting side is where a pawn can ____.|promote|castle|resign
The special chess move involving a king and a rook is called ____.|castling|promotion|checkmate
A standard six-sided die has opposite faces adding to ____.|7|6|8
Rolling two standard dice gives a maximum total of ____.|12|10|14
A standard playing-card deck without jokers has ____ cards.|52|54|48
A standard playing-card deck has ____ suits.|4|2|6
One suit in a standard deck has ____ cards.|13|12|14
There are ____ red cards in a standard deck without jokers.|26|24|28
The suit with a black three-leaf shape is ____.|clubs|spades|hearts
The card rank between jack and king is ____.|queen|ace|ten
Five nonconsecutive cards of one suit in poker make a ____.|flush|straight|full house
Three cards of one rank and two of another make a ____.|full house|straight|flush
In blackjack, the largest total that is not a bust is ____.|21|20|22
In blackjack a king is worth ____ points.|10|13|11
In tennis a score of zero is called ____.|love|nil|blank
The target line length in Connect Four is ____.|4|5|3
In rock, paper, scissors, the move that beats scissors is ____.|rock|paper|scissors
In rock, paper, scissors, paper beats ____.|rock|scissors|paper
A soccer team starts a standard match with ____ players on the field.|11|10|12
The number of points for a successful basketball free throw is ____.|1|2|3
One game of ten-pin bowling consists of ____ frames.|10|9|12
In bowling, knocking down every pin with the first ball is a ____.|strike|spare|split
A standard basketball team on the court has ____ players.|5|6|7
A normal tic-tac-toe grid has ____ spaces.|9|12|16
In tic-tac-toe the opponent of X usually plays ____.|O|Y|Z
An 8-ball pool table normally has ____ pockets.|6|4|8
In table tennis one player uses a paddle to hit a ____ over the net.|ball|puck|shuttlecock
The object hit in badminton is a ____.|shuttlecock|puck|ball
A relay runner passes a ____ to the next runner.|baton|medal|ribbon
In golf, one stroke under par on a hole is called a ____.|birdie|eagle|bogey
The first move in a standard chess game is played by ____.|White|Black|the referee
"""),
}

NUMBERS = dict(zip("""
zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen
fifteen sixteen seventeen eighteen nineteen
""".split(), range(20)))
for _i, _tens in enumerate("twenty thirty forty fifty sixty seventy eighty ninety".split(), 2):
    NUMBERS[_tens] = _i * 10
    for _name, _n in list(NUMBERS.items())[1:10]:
        NUMBERS[_tens + _name] = _i * 10 + _n


def display(text, normalize):
    """Use Arabic digits for all whole-number candidates in the English deck."""
    key = normalize(text)
    if key in NUMBERS:
        return str(NUMBERS[key])
    if text.strip().isdecimal() and len(text.strip()) <= 5:
        return str(int(text))
    return text
