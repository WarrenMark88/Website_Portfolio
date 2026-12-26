// ============================================================
// NPC DIALOGUE
// What every character says when a visitor talks to them.
//
// HOW TO CHANGE IT
// ----------------
// Each character has a list of lines. One line is one text box, and the
// visitor presses SPACE, ENTER or clicks to see the next one:
//
//     "Mom": [
//         "This is the first box.",
//         "This is the second box."
//     ],
//
// - Put every line in "quotes" with a comma after it.
// - To use a quote mark inside a line, write \" like this: "Say \"hi\"!"
// - Keep a line under about 110 characters so the box stays small.
// - Names must match the npcs list in script.js exactly.
// - A character with no lines just says "..."
// ============================================================

window.NPC_DIALOGUE = {

    // -------------------------------------------------- IN TOWN
    "Oak": [
        "Hello there! Welcome to the world of Warren! My name is Oak, Prof. Oak.",
        "Walk up to anything and press SPACE to take a closer look.",
        "Warren's resume is in the ball just south of here. Go and check it out!"
    ],
    "Assistant": [
        "Press B to hop on your bike!",
        "It only works outside, so you'll walk once you go in a building."
    ],
    "Justin": [
        "I'm Warren's best friend!",
        "I've known him since 4th grade, but I sadly moved during 7th grade.",
        "We still talk every day and I even visited last summer!"
    ],
    "Old Man": [
        "Yesterday is history, tomorrow is a mystery, but today is a gift.",
        "That is why it is called the present. - Master Oogway"
    ],
    "Security Guard": [
        "I chased after people while Warren stayed at Chestnut Residence.",
        "I've been trying to lighten up ever since Warren moved out."
    ],
    "Runner": [
        "Huff... huff...",
        "Can't stop! I'm training for a milk mile!"
    ],
    "Vendor": [
        "I negotiated a $40k deal with Warren.",
        "He ended up saving loads of money!"
    ],
    "Brian": [
        "I'm crazy at Table Tennis.",
        "Once I get a good paddle, no one will stop me!"
    ],
    "Ryan": [
        "I run way too many clubs!",
        "I don't know how I manage to balance it all."
    ],
    "Moujan": [
        "I love watching Jayden run."
        
    ],
    "Jayden": [
        "I like that my running has caught an audience!",
        "Anyways, I'm unbeatable at Table Tennis."
    ],
    "Henry": [
        "I had way too many classes with Warren in high school.",
        "He carried me in physics and math."
    ],
    "Zain": [
        "I love Minecraft.",
        "We need to make another Minecraft server."
    ],
    "Aden": [
        "I used to be an actor.",
        "See if you can find me on the show Sort Of."
    ],

    // -------------------------------------------------- WARREN'S ROOM
    "Hudson": [
        "Oh, hey! Looking for Warren?",
        "Check the TV. It has everything you want to know."
    ],

    // -------------------------------------------------- WARREN'S HOUSE
    "Mom": [
        "Hi, Warren! Make yourself at home.",
        "You need to eat something, you're getting too skinny."
    ],
    "Dad": [
        "Hey there! Have you tried the piano?",
        "Go ahead, play us something."
    ],

    // -------------------------------------------------- THE HEARTH
    "Josh": [
        "I'm crazy smart and very humble.",
        "I pushed Warren to do better during 1st year!"
    ],
    "Yawen": [
        "Warren is directionally challenged.",
        "I had to help him navigate his way across campus."
    ],
    "Will": [
        "I went to high school with Warren.",
        "I graduated as our year's valedictorian!"
    ],
    "Corey": [
        "I love going to the gym.",
        "Our split is upper-lower, although we skip lower a lot."
    ],

    // -------------------------------------------------- THE LAB
    "Prof. Oak": [
        "Welcome to my lab!",
        "Warren's projects are in the Pokédex on the table.",
        "Also, you see that machine beside me? Go ahead, choose your starter!"
    ],
    "Sean": [
        "I did research over the summer.",
        "I made a LinkedIn post showcasing it, Warren came to check it out!"
    ]
};
