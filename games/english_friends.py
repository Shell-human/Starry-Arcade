"""English tabletop prompts. This module contains no seat or user data."""


def _rows(lines):
    return [tuple(x.strip() for x in line.split("|")) for line in lines.strip().splitlines()]


WORD_PACKS = {
    "classic": _rows("""
cat|dog
lamp|candle
lemon|lime
rain|snow
button|zipper
tea|coffee
moon|sun
plane|train
map|globe
comic|novel
clock|watch
key|lock
desk|table
pencil|marker
dragon|unicorn
soccer|tennis
soap|shampoo
skateboard|scooter
clown|magician
hat|hood
bowl|cup
fox|wolf
finger|toe
fork|spoon
lake|ocean
shoe|boot
spider|ant
"""),
    "food": _rows("""
apple|pear
jam|honey
rice|noodles
mango|peach
sandwich|burger
soup|stew
milkshake|smoothie
almond|peanut
pizza|flatbread
cheese|butter
carrot|potato
ketchup|mustard
cake|pie
coffee|cocoa
shrimp|crab
taco|burrito
ice cream|sorbet
waffle|pancake
yogurt|pudding
soda|lemonade
cookie|brownie
grape|cherry
bread|bagel
pepper|chili
"""),
    "close": _rows("""
rain|drizzle
island|peninsula
fog|smoke
hike|walk
bottle|flask
elevator|escalator
scarf|shawl
seal|otter
lizard|gecko
fork|rake
doodle|sketch
comic|cartoon
leather|suede
hill|mountain
muffin|cupcake
boat|canoe
chicken|turkey
lion|tiger
guitar|ukulele
glasses|goggles
wave|tide
thermos|kettle
clock|timer
jacket|coat
ankle|wrist
"""),
    "places": _rows("""
airport|station
library|bookstore
aquarium|zoo
park|garden
hotel|motel
kitchen|bakery
mall|market
school|college
castle|palace
museum|gallery
beach|pool
bridge|tunnel
cafe|restaurant
waterfall|river
cinema|theater
church|temple
farm|orchard
desert|canyon
forest|jungle
attic|basement
garage|workshop
court|field
classroom|lab
village|town
"""),
}

VOICE = """
Say yes
Say no
Say sorry
Say thank you
Say please
Say hello
Say wait
Say really
Say maybe
Say okay
Say because
Say what
Say where
Say when
Say how
Say never
Say always
Say again
Say mine
Say your name
Say a number
Name a city
Name a color
Name an animal
Name a food
Ask a question
Repeat a word
Start to sing
Laugh out loud
Whisper
Give a compliment
Finish a sentence for someone
Mention the time
Call someone by name
Make an animal sound
Count out loud
Give an example
Describe the weather
Say a day of the week
Ask for help
""".strip().splitlines()
MOTION = """
Touch your hair
Touch your nose
Touch your ear
Rest your chin on your hand
Clap your hands
Wave
Point at someone
Look at the ceiling
Look behind you
Check the time
Pick up your phone
Take a sip
Raise one hand
Cross your arms
Cross your legs
Fold your hands
Tap the table
Lean forward
Lean back
Turn to your left
Turn to your right
Nod
Shake your head
Make a thumbs-up
Cover your mouth
Scratch your head
Adjust your sleeve
Move your chair
Make a fist
Raise both eyebrows
Reach for something
Stand up
Wink
Give a high five
Stretch
Draw in the air
Hold up two fingers
Look at your hands
Shrug
Make a heart with your hands
""".strip().splitlines()
HEART_PACKS = {"voice": VOICE, "motion": MOTION, "all": VOICE + MOTION}

ICE = """
What snack should come with a user manual?
If you could live in one season forever, which one?
Which small sound makes you happy?
What would you name a boat?
What was your first collection?
Which fictional place would you visit for a day?
What is the best thing about a rainy weekend?
Which chore gets easier with a friend?
If you owned a cafe, what would be its signature drink?
What would you do with an extra hour today?
Which animal would make a great tour guide?
What is a small skill you would like to learn?
What would be the title of a movie about your morning?
What is a hobby you want to try this year?
Which fruit makes the best dessert?
If your backpack could talk, what would it ask for?
What is your favorite silly word?
What was the last thing that made you laugh?
Which object in this room deserves a holiday?
What can you make without a recipe?
Which local place would you show a visitor first?
If you could design a stamp, what would it show?
What did you like to draw as a kid?
Which everyday object could you live without?
What would you like to see from your window?
What is a great breakfast on a busy day?
If you ran a museum, what would you put in it?
Which smell reminds you of a trip?
What is a surprising food combination that works?
How would you spend a free afternoon outdoors?
""".strip().splitlines()
TRUTHS = ICE + """
What talent have you never shown this group?
What is the nicest surprise you have planned for someone?
When did you last change your mind about something?
What was a harmless childhood misunderstanding?
Which unpopular opinion about food will you defend?
Which question do you wish people would ask you?
What was the best piece of advice you almost ignored?
What is the silliest thing you were once afraid of?
What do you keep even though you never use it?
Which compliment have you remembered for years?
What is a habit you picked up from someone else?
What is something you learned later than everyone else?
What did you buy for the packaging alone?
What is the longest you have worked on a gift?
When did you last laugh at the wrong moment?
What little victory deserves a celebration right now?
What tiny detail do you notice that most people miss?
What would you teach if you had a class for one day?
Which nickname would you choose for yourself?
What would your younger self find surprising about you?
""".strip().splitlines()
SPOKEN = """
Announce tomorrow's weather on the moon.
Give a ten-second award speech for a spoon.
Tell us a story using exactly six words.
Speak like a tour guide describing your chair.
Explain a sandwich to an alien.
Give the person before you a superhero name and explain it.
Count from five to one in a different mood each time.
Invent a short commercial for a sock.
Explain the rules of a made-up sport.
Describe a color without saying its name.
Make a sound for a very slow elevator.
Tell the group about your day as a pirate.
Pretend you are a sports commentator watching paint dry.
Interview an imaginary houseplant.
Make up a one-sentence mystery for the group to solve.
Pitch a restaurant that only serves toast.
Speak in questions for the next three sentences.
List five things that could fit in your pocket.
Explain how to brush your teeth without saying brush or teeth.
Invent a proverb about a banana.
Give a movie trailer voice-over for a lost pencil.
Announce the opening of a tiny bridge.
Make up a silly excuse for a late train.
Perform a phone call between two very different robots.
Tell a short story where every name starts with B.
Describe the last game as a nature documentary.
Make up a birthday wish for a traffic light.
Give a dramatic reading of a grocery list.
Count to ten without saying three or seven.
Describe your ideal picnic using five words.
""".strip().splitlines()
CHARADES = """
Mime putting up a tent in a strong breeze.
Draw a bicycle in the air.
Pretend to open an enormous present.
Act out the moment an elevator goes sideways.
Pretend your hands are two friends meeting at the station.
Mime holding a very heavy balloon.
Freeze like a statue deciding where to go.
Do three different silent greetings.
Act like a sleepy conductor leading an orchestra.
Show us how a cat would type an email.
Mime painting a very tall wall.
Draw a star with your eyes closed.
Act out a slow-motion sneeze.
Pretend you just saw a shooting star.
Mime a robot trying on shoes.
Show your best victory pose.
Act out walking against the wind using only your hands.
Give an imaginary plant a haircut.
Show a magic trick with no props.
Mime an adventurous journey across a desk.
""".strip().splitlines()
DARES = SPOKEN + CHARADES

SYNC_CARDS = _rows("""
For a short trip?|Mountains|Beach
A treat after dinner?|Fruit|Cake
On a rainy day?|Go for a walk|Stay inside
For a new skill?|Practice alone|Find a teacher
A perfect morning?|Sleep late|Catch sunrise
If time stood still?|Read|Explore
A superpower?|Fly|Teleport
To explore the city?|Train|Bicycle
For a new pet?|Cat|Dog
A movie night?|Comedy|Mystery
A big decision?|Plan ahead|Trust my gut
One more course?|Soup|Dessert
An empty room?|Dance studio|Library
On the road?|Pick the music|Read the map
At a concert?|Front row|Balcony
Get a present?|Surprise|Wish list
If you could see one?|Deep ocean|Outer space
At a party?|Tell a story|Listen
A late snack?|Sweet|Salty
Play together?|Board game|Video game
A home project?|Cook|Paint
A long flight?|Window|Aisle
A new instrument?|Piano|Guitar
A free weekend?|City break|Camping
A morning drink?|Coffee|Tea
One extra hour?|Keep it now|Save it for later
Group project?|Start it|Finish it
At the museum?|Art|History
When packing?|Travel light|Bring it all
On a day off?|Make plans|Improvise
A game night?|Team up|Compete
Dinner out?|Go somewhere new|An old favorite
Watch a race?|At the track|On the couch
A cozy room?|Big windows|A fireplace
A perfect photo?|Candid|Posed
A new hobby?|Gardening|Photography
""")
