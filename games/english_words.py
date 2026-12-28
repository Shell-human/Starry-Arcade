"""Original English prompts. Only the active cards ever reach the browser."""
import re
import unicodedata

# Draw and Code Intercept use concrete prompts. Keep nouns short enough for
# the little cards and avoid the same word twice, even across categories.
OBJECTS = """
anchor acorn apple apron arrow airplane avocado ant arm astronaut atlas
baby bag balloon banana barn barrel basket bat bathtub bean bear bed bee beetle
belt bicycle bird boat bone book boot bottle bow bowl box branch bread bridge
broom brush bucket butterfly button bus bench beet beaver bell blade
brick burger backpack bakery battery beard blanket blender broccoli
cabinet cactus cake calf camera candle canoe cap car carrot castle cat chair
cheese cherry chicken chimney chip clock cloud clover coat coffee coin comb
cookie corn cow crab crown cup curtains cube cave cabbage canopy
cart ceiling chalk chess chest circle circus cliff coconut
compass cone coral couch crane crow cucumber cupcake cushion crystal
desk diamond dice dinosaur dog doll dolphin door doughnut dragon drum duck
dress desert diver domino donkey drawer drill
eagle ear egg elephant envelope eye earth elbow engine earring
face factory fan feather fence fire fish flag flashlight flower fly fork fox
frog ferry field finger forest fountain frame fruit football fridge
garden ghost giraffe glass glasses glove goat grape grass guitar goose gorilla
gate gift globe glue goal goldfish grapefruit gym
hammer hand hat heart helicopter hill horse house hair hamster hanger harp
helmet hippo hive honey hook hose hut horn hoop hospital hotel
ice igloo island insect iron ink iceberg
jacket jar jelly jellyfish jewel jug juice jump
key kite knife kettle keyboard kiwi kitten knee kangaroo king koala
ladder lamp leaf lemon letter light lion log lake library lock lizard
lightning lettuce lighthouse lip lobster luggage
mango map mask moon mountain mouse mug mushroom mirror monkey magnet milk
microphone mitten monster motor marker marble medal melon mouth
nail nest nose notebook needle newspaper net
octopus orange owl onion ocean oven oar ostrich otter
panda paper peach pear pen pencil piano pie pizza plane plant plate pot
puppy puzzle paint palace palm parrot peanut penguin phone photo pig pillow
pineapple pipe pirate pocket pool popcorn potato pumpkin purse pyramid
queen question quilt
rabbit rainbow rain robot rocket road rock ring rose raccoon raft rake river
rope rooster root ruler radio roof rug
sandwich scissors shark ship shoe snake snowman sock sofa spoon star sun
skateboard sheep shell shield skull slide snail snow snowflake spider
squirrel stamp stairs statue strawberry sweater swing sword soap school smile
scarf scooter sausage seal seed shop shower sink skirt sled sloth
table tent tiger tomato train tree truck turtle television ticket tie toaster
tooth tower triangle trophy tulip tunnel toothbrush tractor trumpet
umbrella unicorn uniform
vase violin volcano van vegetable village
watch watermelon whale wheel window wolf worm web wagon wallet
windmill wing wizard water witch well winter wood wool
yacht yarn yogurt
zebra zipper zoo
""".split()

DRAW = list(dict.fromkeys(OBJECTS + [
    "air balloon", "alarm clock", "baby bird", "banana peel", "birthday cake",
    "bookshelf", "bus stop", "campfire", "candy cane", "card trick",
    "coffee cup", "cotton candy", "dance floor", "dark cloud", "daydream",
    "doorbell", "drum kit", "egg shell", "falling star", "ferris wheel",
    "fire engine", "fish tank", "flying kite", "football goal", "garden hose",
    "gift box", "gold medal", "guitar solo", "hair dryer", "hot dog",
    "ice cream", "ice cube", "ice skate", "jigsaw puzzle", "jump rope",
    "lemon tree", "light bulb", "magic wand", "mailbox", "milkshake",
    "mountain bike", "night sky", "paper plane", "park bench", "pencil case",
    "piggy bank", "pirate ship", "polar bear", "race car", "rain boots",
    "reading lamp", "roller coaster", "sandcastle", "school bus", "seashell",
    "sleeping bag", "snow angel", "space suit", "spider web", "starfish",
    "steam train", "stop sign", "street lamp", "sunglasses", "swimming pool",
    "teapot", "teddy bear", "tennis ball", "toy train", "treehouse",
    "walking stick", "water slide", "wedding ring", "window seat", "wishing well",
]))

AGENTS = list(dict.fromkeys(w for w in OBJECTS + """
acid action air alien amber angle arch army artist ash atom autumn
bank bar band ball beam bill black board bolt bomb bond
bug bush bark bronze block bubble brass brake bright
court captain cash card cable cell center chain champion charge check
club cold comic cook copper copy corner cotton cover crash cut
date day deck degree doctor draft dream drop
dust dye dance death deep double drive dry dark
east effect end energy event edge
fair fall farm fast file film flash floor flute force foot
fortune front frost fuel
game gas giant gold good grace green guide
head hide hole heat high hit hood host hour
idea image
jam jet joker judge jury
knight knot
land lead life line link luck lunch left
mail march match medicine metal mint model mark mine
note night north nurse novel
office oil open order organ olive opera
park party pass pilot place player plot point
pound press price prince public punch pearl
quick
race ray record red right round rule
sail scale shot silver sound space spring staff
stage state stick stone story suit spot stream string square
tank tap teacher temple theater time track trip
union unit
vacuum value violet volume voice
wall war wave west wind wire word world
yard yellow
zone
""".split() if 3 <= len(w) <= 7))
CODES = list(dict.fromkeys(w for w in OBJECTS + AGENTS if 4 <= len(w) <= 9))

STARTERS = [
    "A penguin hires a flamingo to teach ballet.",
    "A cat tries to return a thunderstorm to the store.",
    "An astronaut plants a sunflower on the moon.",
    "Three tiny ducks rescue a stranded ship.",
    "A dinosaur hides behind a parking meter.",
    "A vampire orders extra garlic at a bakery.",
    "A rabbit pedals a giant carrot to school.",
    "A sleepy robot irons the evening newspaper.",
    "Two pirates argue over the last slice of pie.",
    "A witch races a vacuum cleaner through the clouds.",
    "A frog crowns a goldfish king of the pond.",
    "A wizard tries to open an umbrella indoors.",
    "A shark gets a checkup at a tiny dentist's office.",
    "A snowman enjoys a picnic inside the freezer.",
    "A bear teaches a cactus how to hug.",
    "A pirate uses a treasure map as a napkin.",
    "A giant chases a runaway sock downtown.",
    "An owl delivers a pizza to the wrong tree.",
    "A turtle takes a taxi to a marathon.",
    "A ghost auditions for a puppet show.",
    "An elephant tightrope walks above a circus.",
    "An octopus takes eight puppies for a walk.",
    "A spy hides inside a bowl of noodles.",
    "A traffic light tries to conduct a school orchestra.",
    "A whale wears a parachute over a tiny pond.",
    "Two carrots set off in a soap bubble.",
    "A pancake escapes from a hungry chef.",
    "A chicken sends a postcard from a submarine.",
    "A toaster makes breakfast for a family of rocks.",
    "A penguin reads a map upside down at the beach.",
    "A knight protects a cupcake with a frying pan.",
    "A raccoon takes a mirror selfie at midnight.",
    "A sheep knits a sweater for a cold cloud.",
    "A dog digs a tunnel to the moon.",
    "A snail leaves a sparkling trail through a museum.",
    "A detective follows a trail of melted ice cream.",
    "A fish blows a bubble big enough to live in.",
    "A kangaroo claims a lost suitcase at the airport.",
    "The last leaf of autumn refuses to fall.",
    "A drumstick proposes to a spoon.",
    "Two mountains play catch with the sun.",
    "A dragon sneezes at a birthday party.",
    "A walking sandwich carries a school backpack.",
    "A family of clocks misses the morning train.",
    "A happy cloud follows a gloomy umbrella.",
    "A houseplant comically outgrows its apartment.",
    "A painter gives a zebra new stripes.",
    "The moon practices smiling in a lake.",
    "A koala camps on top of a traffic cone.",
    "A dolphin delivers a singing telegram by boat.",
]

SPECTRA = [
    ("Freezing", "Boiling"), ("Silent", "Deafening"), ("Tiny", "Enormous"),
    ("A bargain", "A rip-off"), ("Easy to learn", "Hard to learn"),
    ("Ordinary", "Once in a lifetime"), ("Very slow", "Lightning fast"),
    ("Best alone", "Better together"), ("Messy", "Spotless"),
    ("A terrible gift", "A perfect gift"), ("Overrated", "Underrated"),
    ("For breakfast", "For dinner"), ("Soothing", "Stressful"),
    ("Ugly", "Beautiful"), ("Safe", "Dangerous"), ("Sad", "Funny"),
    ("Boring", "Exciting"), ("Overnight", "Takes years"), ("Soft", "Hard"),
    ("Useless", "Essential"), ("Forgettable", "Iconic"), ("Old", "New"),
    ("Easily broken", "Indestructible"), ("Cheap", "Expensive"),
    ("Predictable", "Surprising"), ("Up close", "Far away"),
    ("Summer", "Winter"), ("Bad luck", "Good luck"), ("Sweet", "Salty"),
    ("Could skip it", "Worth the wait"), ("Quiet night in", "Big night out"),
    ("Made by hand", "Made by machine"), ("Private", "Public"),
    ("Common", "Rare"), ("Invisible", "Hard to miss"), ("Dull", "Sharp"),
    ("Messy to eat", "Easy to eat"), ("City", "Country"), ("Bad habit", "Good habit"),
    ("Over in a flash", "Feels endless"), ("Fiction", "Fact"),
    ("Short trip", "Long journey"), ("A waste of time", "Time well spent"),
    ("Bad disguise", "Great disguise"), ("Fragile", "Heavy duty"),
    ("Snail's pace", "Full sprint"), ("A small favor", "A huge favor"),
    ("Far too early", "Far too late"), ("Easy to carry", "Need a truck"),
    ("Rough", "Smooth"), ("By the book", "Breaks the rules"),
    ("A bit chilly", "Scorching hot"), ("Childhood", "Adulthood"),
    ("Creative", "Practical"), ("Not scary", "Terrifying"), ("Cozy", "Uncomfortable"),
    ("Small talk", "Deep conversation"), ("A close call", "Clear winner"),
    ("A tiny snack", "A feast"), ("Easy to draw", "Hard to draw"),
    ("At home", "Outdoors"), ("Everyday food", "Special occasion"),
    ("Would forget", "Would save"), ("Easy to spell", "Hard to spell"),
    ("A day off", "A busy day"), ("An accident", "Part of the plan"),
]

# Word Bomb is case-insensitive. A small, intentionally curated deck makes
# strict mode reproducible on every server, without a third-party dictionary.
COMMON = "etaoinshrdlucmbfpgywkv"
WORDS = frozenset([w for w in DRAW if w.isalpha()] + AGENTS + """
able acre aged also area away axis aunt aide auto anew ache apex airy arts aria
back bake base bath beat been best blow blue body
born both bulk burn busy bike bite bias boil bold boom
boss bulb bump bury buzz bass bend bent beef bare bead
call calm came care case cast chat city coal code come cool
core cost crew crop camp crib clay clap claw coil cope cord curl cute cage cane
chop chef chin clip coke cork clue cape clam
data dawn days dead deal dear deny dial diet disc dish duty down draw
dull damp deer dock dove drag dome dive dusk
each earn ease easy else even ever exam exit eyes envy epic echo eggs edit emit emir eats
fact fail fear feed feel feet fell felt fill find fine firm
five flat flow food form free from full fund folk four fame fade fake fare foam foil fool
flew flip future fit flea flee
gain gave gear girl give glad gone gray grow gulf
grid grip guest grew golf glow gown gene grim
half hall hang hard have hear held help here hold home hope huge hurt
hero hunt hint howl herb heel herd hatch hail
inch into item icon idle itch
just join joke junk jazz jail joy jack jeans job
keep kept kill kind knew know kick keen kiss kitchen kilo
lack last late less like list live long look lord lost love lady lane
lift lime lose lean load loaf lawn loop loud lump
made main make many mass meal mean meet menu mile mind miss more most move much must meat
male math melt mood myth mice mild movie magic mix
name near need news next nice nine none neck noon navy noise now
once only over odds oral okay oath own often one oily obey orca
page paid pair part past path plan play poor post pull push pace pack pain
pants pick pink plug poem pond port pose pour plus peak pine proof
quiz quit quite quiet quill queue quote quack quartz
rate read real rest rich ride rise risk role room rush roll
rare rice rail rank run rat row ramp rack reply return
safe said sale same save seat seem seen send sent show side sign site size slow soft some
song soon sort step stop such sure swim salt sand skin silk sick seek
soar spin soup shut skip sour stay shed
take talk tall team tell term test than that them then they this told took town true turn
type taste tape task tea tiny top toy tune tail tile tilt tool trap tray twin
upon used user undo ugly urge uncle under upset up us use usually
very view vote vine valley video vast vent vet visa visit
wait walk want wear week went were what when wide wife will wish with work year
warm wash weak white wild win wine wise
xenon xylophone yet yes yoga young youth yesterday yourself yo
zero zoom zip zing zany
airport animal answer around art ask act age add and all bad
beach bet big boy bring build buy
change child choose church clean close color computer count country course
did do drink eat enjoy family father fight first
for friend go great ground happy has
he hello her him his hot how if in is it
kid language large laugh learn leave let
listen little man may me minute money month morning
mother music my never new no not number of off old on
or other our out people put
sea see she sit small so stand start street
the their there these thing think to today together too try two
was way we where which who why
woman would write you your
""".split())


def _index(four, chain):
    bank = {}
    for word in sorted(WORDS):
        if four and len(word) != 4:
            continue
        for letter in (word[0] if chain else set(word)):
            bank.setdefault(letter, []).append(word)
    return bank


INDICES = {(four, chain): _index(four, chain)
           for four in (False, True) for chain in (False, True)}
SIZES = {four: sum(map(len, INDICES[four, True].values())) for four in (False, True)}



def canonical(text):
    """Fold case and punctuation, including spaced versions of the same prompt."""
    value = unicodedata.normalize("NFKC", text).casefold()
    return "".join(c for c in value if c.isalnum()) or value.strip()


def mentions(text, word):
    """Catch 'an I-C-E cube', but still allow 'nice' as a clue for 'ice'."""
    key = canonical(word)
    value = unicodedata.normalize("NFKC", text).casefold()
    if key not in canonical(value):
        return False
    if not key.isascii() or not key.isalnum():
        return True
    phrase = r"[^a-z0-9]*".join(key)
    return re.search(r"(?<![a-z0-9])" + phrase + r"(?![a-z0-9])", value) is not None


def unique(words):
    seen = set()
    out = []
    for word in words:
        key = canonical(word)
        if key and key not in seen:
            seen.add(key)
            out.append(word)
    return out
