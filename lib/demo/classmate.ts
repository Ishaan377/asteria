import type { TeachReport } from "@/lib/ai/schemas";
import type { Glance } from "@/lib/glance";
import type { Mood } from "@/lib/mood";
import type { Turn } from "@/lib/teachback";

/**
 * The sample map's classmate. There is no AI here: it follows a script written for each concept, listening for the
 * key ideas and the usual mix-ups. The app's own Teach-Back reads the explanation with a model instead.
 */
type Point = {
  /** Words that show the idea came through. */
  heard: RegExp;
  /** What a classmate who missed it would ask. Never contains the answer. */
  ask: string;
  got: string;
  missed: string;
};
type Slip = {
  tag: string;
  heard: RegExp;
  ask: string;
  claim: string;
  fix: string;
  /** Saying this later puts it right. */
  mended: RegExp;
};
export type Script = { points: Point[]; slips: Slip[]; stretch: string };

export const demoClassmate: Record<string, Script> = {
  fractions: {
    points: [
      { heard: /(divid|cancel|simplif|reduc).{0,60}(both|top and (the )?bottom|numerator and (the )?denominator|same (number|thing|amount))|common factor|(both|top and (the )?bottom).{0,50}(divid|multipl|same (number|thing))/, ask: "If I had 6/8, what exactly would I do to it to make it simpler?", got: "You simplify by doing the same thing to the top and the bottom.", missed: "How you simplify: what happens to the top, and what happens to the bottom." },
      { heard: /same (value|amount|size|number|fraction|thing as)|equal|equivalent|doesn'?t change|does not change|still (the same|worth)|stays the same/, ask: "If I write 3/4 where it said 6/8, have I changed how much pizza there is? How do you know?", got: "The simplified fraction is still the same amount.", missed: "That the new fraction is worth the same as the old one." },
    ],
    slips: [
      { tag: "halve-one-part", heard: /(only|just) (divide |halve |change |do )?(the )?(top|bottom|numerator|denominator)|divide the (top|bottom|numerator|denominator)( number)? (only|by \d+)( and)? (leave|keep)|(leave|keep) the (top|bottom|numerator|denominator)/, ask: "Hang on. If I start with half a pizza, 2/4, and change just one of the numbers, do I still have half a pizza?", claim: "You can change only the top or only the bottom.", fix: "Divide the top and the bottom by the same number: 6/8 = 3/4.", mended: /both|top and (the )?bottom|numerator and (the )?denominator/ },
      { tag: "flip-same", heard: /flip (it|them|the)|upside down|swap the top/, ask: "So is 2/4 of a cake the same as 4/2 of a cake?", claim: "Flipping a fraction keeps it the same.", fix: "Flipping changes the value: 2/4 is a half, 4/2 is two.", mended: /not the same|changes|different/ },
    ],
    stretch: "Could you show me with one you haven't used yet, say 10/15?",
  },
  algebra: {
    points: [
      { heard: /both sides|each side|other side too|same (thing )?(to|on) (the )?(both|each|other)|balance/, ask: "When you take something away from one side, what happens to the other side?", got: "Whatever you do to one side, you do to the other.", missed: "What has to happen to the other side when you change one side." },
      { heard: /revers|undo|opposite|inverse|backward|last (step|thing) first|subtract.{0,40}(then|before|and).{0,20}divid/, ask: "In y = 3x + 6, how do you know which bit to deal with first?", got: "You undo the steps in reverse order.", missed: "Which step to undo first, and why." },
    ],
    slips: [
      { tag: "sign-across", heard: /(just )?(move|bring|carry) (it|the \w+|them) (across|over|to the other side)(?!.*(sign|opposite|minus|subtract))/, ask: "If I just carry the 6 across in x + 6 = 10, what do I get, and does it work when I check?", claim: "A term can move across the equals sign as it is.", fix: "Subtract it from both sides, so it changes sign: x + 6 = 10 gives x = 10 − 6.", mended: /sign|subtract|opposite|minus|both sides/ },
    ],
    stretch: "How could I check that my answer is right without asking you?",
  },
  functions: {
    points: [
      { heard: /(exactly |only |just )?one (output|answer|result|value|number out|y\b)|single (output|answer|result)|unique/, ask: "If I put the same number in twice, could I get two different answers?", got: "Each input gives exactly one output.", missed: "How many outputs one input can have." },
      { heard: /(input|number|value|\bx\b).{0,60}(output|\bout\b|answer|result|\by\b)|\bput.{0,20}\b(in|into)\b|replace|substitut|plug/, ask: "What would I actually do to find f(3) if f(x) = 2x + 1?", got: "You put the input into the rule and work out what comes out.", missed: "What you do with the input to get the output." },
    ],
    slips: [
      { tag: "f-as-multiply", heard: /f times|times f|multiply f|f multiplied/, ask: "Is f a number there? What would its value be?", claim: "f(3) means f times 3.", fix: "f(3) means the output of the rule f when 3 goes in.", mended: /put|rule|input|not (multipl|times)/ },
      { tag: "shared-output", heard: /(two|different) inputs can(no|')?t (have|give|share)/, ask: "What about squaring: what do 3 and −3 give?", claim: "Two inputs can't give the same output.", fix: "They can: 3² and (−3)² are both 9. What can't happen is one input with two outputs.", mended: /can (have|give|share)|both give|same output/ },
    ],
    stretch: "Is 'a number and its square roots' one of these? Why, or why not?",
  },
  graphs: {
    points: [
      { heard: /(\bx\b|input|across|horizontal|along).{0,80}(\by\b|output|\bup\b|vertical|height)/, ask: "I'm looking at one dot on the line. What are its two numbers telling me?", got: "Across is the input and up is the output.", missed: "What the across direction and the up direction each stand for." },
      { heard: /(go|goes|going|slop|line|mov).{0,40}(up|down|rise|rising|fall|flat)|increas|decreas|(isn'?t|not) changing|steep/, ask: "How would I tell from the picture alone whether the thing is growing?", got: "The shape shows whether the output is rising, falling or staying put.", missed: "What the line going up, down or flat tells you." },
    ],
    slips: [
      { tag: "flat-is-steady", heard: /flat.{0,40}(steady|constant|same) speed/, ask: "On a distance graph that's flat, where is the person after one minute, and after two?", claim: "A flat line on a distance graph means a steady speed.", fix: "Flat means the distance isn't changing, so nothing is moving.", mended: /not moving|still|stopped|isn'?t changing/ },
    ],
    stretch: "What would the graph look like for someone who walks, stops, then walks back?",
  },
  slope: {
    points: [
      { heard: /rise.{0,30}(over|divided by|by|\/).{0,15}run|(change|difference) in y.{0,40}(over|divided by|by|\/|per).{0,20}(change|difference)? ?(in )?x|how much (y|it) (goes up|changes|rises|climbs).{0,50}(each|every|per|one|1|when x)|up.{0,30}(divided by|over|for (each|every)).{0,20}(across|along|step)/, ask: "I've got two points. What do I do with them to get one number?", got: "Slope compares how far up with how far across.", missed: "Which change is divided by which." },
      { heard: /steep|tilt|how (much|fast|quickly).{0,40}(up|climb|rise|change|goes)|for (each|every)|per (step|unit)|each (step|1)|one step/, ask: "Say the answer comes out as 3. What does that 3 tell me about the line?", got: "The number says how steep the line is: how far up for each step across.", missed: "What the number means on the line itself." },
    ],
    slips: [
      { tag: "run-over-rise", heard: /run (over|divided by|\/|by) (the )?rise|\bx (over|divided by|\/) y\b|change in x (over|divided by) (the )?change in y|across (over|divided by) up/, ask: "So with a really steep hill, up 10 and across 1, what number would you get? Does that sound steep?", claim: "Slope is run over rise.", fix: "It's rise over run: how far up, divided by how far across.", mended: /rise (over|divided by|\/|by) (the )?run|y (over|divided by|\/) x/ },
      { tag: "rise-only", heard: /(just|only) (the )?(rise|how far up|change in y|height)/, ask: "Two hills both go up 5 metres. One takes 5 metres to do it, the other 50. Same steepness?", claim: "Slope is only how far up the line goes.", fix: "How far across matters too: divide the rise by the run.", mended: /run|across|divide/ },
    ],
    stretch: "What would the number look like for a line going downhill?",
  },
  "rate-of-change": {
    points: [
      { heard: /compared (with|to)|\bper\b|for (each|every)|divided by|\bover (time|the|a)\b|relative to|with respect to|how (fast|quickly)/, ask: "If I tell you the bath filled by 20 litres, what else would you want to know?", got: "A rate compares one change with another.", missed: "What the change is being compared with." },
      { heard: /slope|steep|gradient|(miles|km|metres|litres|degrees|pounds|£|\$).{0,20}(per|an|a|each|every)/, ask: "Can you give me one from real life, with its units?", got: "You tied it to a slope or a real unit, like kilometres per hour.", missed: "An example with units, or how it shows up on a graph." },
    ],
    slips: [
      { tag: "rate-amount", heard: /how much (there is|you have)|total (amount|distance|change)/, ask: "Two cars both went 100 km. Were they equally fast?", claim: "A rate is a total amount.", fix: "A rate is the change divided by the time (or whatever it's measured against).", mended: /per|divid|time|each/ },
    ],
    stretch: "What would a negative one mean?",
  },
  limits: {
    points: [
      { heard: /(approach|close|near|toward|gets? to|heading|tend)/, ask: "Which value am I supposed to look at: the one exactly at the point, or something else?", got: "A limit is about what the outputs head towards near the point.", missed: "That you look near the point, not only at it." },
      { heard: /(not|doesn'?t|even if|even when|without|never).{0,60}(at|equal|reach|exist|defined|there|point|value)|hole|both sides|either side/, ask: "What if x isn't allowed to be that number at all? Is there still an answer?", got: "The function doesn't have to reach the value, or even exist at the point.", missed: "What happens when the function isn't defined at that exact point." },
    ],
    slips: [
      { tag: "limit-is-x", heard: /limit is (the )?(x|number x|input)/, ask: "Take x + 1 when x is nearly 3. What number is the answer heading for?", claim: "The limit is the x-value you're approaching.", fix: "It's the value the outputs approach: for x + 1 near 3, that's 4.", mended: /output|\by\b|function/ },
      { tag: "just-plug-in", heard: /(just|always|simply) (plug|put|substitut)/, ask: "What happens if I put 1 into (x² − 1)/(x − 1)?", claim: "You always just put the number in.", fix: "Putting it in can give 0/0. Look at what the outputs head towards instead.", mended: /approach|close|near|simplif|0\/0|undefined/ },
    ],
    stretch: "How could you find out what it's heading towards, using only a calculator?",
  },
  secant: {
    points: [
      { heard: /two (points|places|spots)|(both|2) points|between.{0,30}points/, ask: "Where does this line touch the curve?", got: "A secant line goes through two points on the curve.", missed: "How many points on the curve the line goes through." },
      { heard: /average|slope.{0,60}(between|over|two points)|overall/, ask: "Its slope is a number. What does that number tell me about the curve?", got: "Its slope is the average rate between those points.", missed: "What its slope tells you about the stretch in between." },
    ],
    slips: [
      { tag: "secant-touches-once", heard: /touch(es)?.{0,30}(one|once|single)/, ask: "If it only meets the curve once, how would I work out its slope?", claim: "A secant line touches the curve at one point.", fix: "That's a tangent. A secant cuts the curve at two points.", mended: /two|secant (cuts|goes)/ },
      { tag: "average-of-values", heard: /average of the (two )?(values|heights|y)/, ask: "Would a flat curve at height 10 have a slope of 10?", claim: "Its slope is the average of the two heights.", fix: "It's the change in height divided by the change across.", mended: /change|divid|rise/ },
    ],
    stretch: "What happens to the line as the two points slide closer together?",
  },
  tangent: {
    points: [
      { heard: /(touch|meet|graze|skim).{0,50}(one|point|curve|just)|one point|just touch/, ask: "How is it different from any other line that crosses the curve?", got: "A tangent just touches the curve at the point.", missed: "How it meets the curve at that point." },
      { heard: /same (slope|steepness|direction|gradient)|slope of the curve|steepness (of the curve )?(at|there)|direction.{0,30}(curve|point)|secant.{0,60}(closer|together|limit)|how (fast|steep).{0,60}(at|moment|instant|point)/, ask: "If I know that line, what do I know about the curve right there?", got: "It has the same steepness as the curve at that point.", missed: "What it tells you about the curve at that point." },
    ],
    slips: [
      { tag: "tangent-once-anywhere", heard: /(never|can'?t|cannot|must not).{0,30}(cross|touch|meet|hit).{0,30}(again|anywhere|else)/, ask: "Picture a really wiggly curve. Could the line run into it later on?", claim: "A tangent can never meet the curve anywhere else.", fix: "It can. What matters is that it matches the curve's direction at that point.", mended: /can (cross|meet|touch)|somewhere else|far away/ },
    ],
    stretch: "How would you get close to it if you could only draw lines through two points?",
  },
  derivative: {
    points: [
      { heard: /slope|steep|gradient|tangent/, ask: "If I look at the graph, where would I see it?", got: "It's the slope of the curve (of its tangent) at a point.", missed: "What it looks like on the graph." },
      { heard: /(instant|moment|exact(ly)?|at (a|one|that|any|each) (single )?(point|time|moment|x))|right (then|there)|limit/, ask: "Is that over a stretch, or somewhere more specific?", got: "It's the rate at one instant, not over a stretch.", missed: "That it's about one instant rather than a whole stretch." },
    ],
    slips: [
      { tag: "deriv-value", heard: /(height|value|y).{0,15} of the (function|curve|graph) at/, ask: "Think of a flat line at height 7. What is it doing as I move along it?", claim: "The derivative is the function's height at a point.", fix: "It's how fast the height is changing there: 0 for a flat line.", mended: /slope|chang|rate|fast/ },
    ],
    stretch: "What would it be at the very top of a hill?",
  },
  "power-rule": {
    points: [
      { heard: /(bring|multipl|power|exponent|move).{0,50}(down|front|by the power|by the exponent|in front|by it)|times the (power|exponent)|power (comes|goes) (down|in front)/, ask: "In x⁵, where does the 5 end up?", got: "The power comes down in front.", missed: "Where the old power goes." },
      { heard: /(subtract|take away|minus|less|lower|reduce|drop|decrease).{0,30}(one|1|power|exponent)|one (less|lower)|n ?[-−] ?1/, ask: "And does the little number on top stay as it was?", got: "The power drops by one.", missed: "What happens to the power afterwards." },
    ],
    slips: [
      { tag: "keep-power", heard: /(power|exponent) (stays|doesn'?t change|remains|is kept)|keep the (power|exponent)/, ask: "Try it on x². If the power stays 2, would the slope of x² be another curve or a straight line?", claim: "The power stays the same.", fix: "It goes down by one: x⁵ becomes 5x⁴.", mended: /one less|minus (one|1)|subtract|lower|drop/ },
      { tag: "integrate-instead", heard: /add (one|1) to the (power|exponent)/, ask: "Does x² get steeper like x³ does, or more simply than that?", claim: "You add one to the power.", fix: "You subtract one. Adding one goes the other way (integrating).", mended: /subtract|minus|less|lower/ },
    ],
    stretch: "What happens to a plain number, like the 7 in x² + 7?",
  },
  "product-rule": {
    points: [
      { heard: /(first|\bone\b|\b[fu]\b).{0,60}(second|other|\b[gv]\b)/, ask: "Why can't I just work with one of the two at a time?", got: "Both parts of the product get a turn.", missed: "That each of the two functions gets a turn." },
      { heard: /\b(add|plus|sum)|\+|together/, ask: "Once each has had its turn, what do I do with the two pieces?", got: "You add the two pieces.", missed: "What to do with the two pieces at the end." },
    ],
    slips: [
      { tag: "product-of-derivs", heard: /multiply (the|their|both|the two) derivatives|derivative of (the first|f|u) times (the )?derivative of|product of the derivatives/, ask: "Try it on x times x. What does your way give, and what is the derivative of x²?", claim: "Multiply the two derivatives.", fix: "Derivative of the first times the second, plus the first times the derivative of the second.", mended: /plus|add|keep (the )?other|leave/ },
    ],
    stretch: "How would you convince me with an example we can check another way?",
  },
  composition: {
    points: [
      { heard: /(output|answer|result|what (comes|you get)).{0,60}(input|into|goes|feed|in the)|feed|inside|into the (other|second|next|outer)/, ask: "Where does the number go after the first function is done with it?", got: "The first function's output becomes the second one's input.", missed: "What happens to the first function's output." },
      { heard: /(inner|inside|\bg\b).{0,40}(first|before|then)|start (with|from) the (inside|inner)|order (matters|is important)|then (the )?(outer|outside|f|second)/, ask: "Say x = 2 in f(g(x)). Where do I begin?", got: "The inside function goes first.", missed: "Which function to do first." },
    ],
    slips: [
      { tag: "compose-as-multiply", heard: /multipl(y|ied|ying).{0,30}(\b[fg]\b|functions|together|them)|f times g/, ask: "If f adds 1 and g doubles, and I put in 5, what happens to the 5, step by step?", claim: "f(g(x)) means f times g.", fix: "It means put g's output into f.", mended: /output|into|inside|not (multipl|times)/ },
      { tag: "outside-first", heard: /(outer|outside|\bf) (one |function )?(first|goes first|happens first)|left to right/, ask: "Could f start before it knows what g(x) is?", claim: "The outside function goes first.", fix: "The inside one goes first: f needs g's output to start.", mended: /inside|inner|g first/ },
    ],
    stretch: "Does swapping the two around ever change the answer?",
  },
  "chain-rule": {
    points: [
      { heard: /(function|something|one).{0,30}(inside|within|in) (a|another|the)|inside.{0,40}outside|outer.{0,40}inner|inner.{0,40}outer|nested|composit/, ask: "How would I spot that I need this rule and not a simpler one?", got: "It's for a function inside another function.", missed: "How to spot when you need it." },
      { heard: /(multipl|times).{0,60}(inside|inner|derivative)|derivative of the (inside|inner)/, ask: "After dealing with the outside, am I finished?", got: "You multiply by the derivative of the inside.", missed: "What to do about the inside after the outside." },
    ],
    slips: [
      { tag: "forget-inner", heard: /(only|just).{0,30}(outside|outer)|(ignore|forget|leave out|don'?t need).{0,20}(inside|inner)/, ask: "If the inside changes twice as fast, does the whole thing care?", claim: "You only need the derivative of the outside.", fix: "Multiply by the derivative of the inside as well.", mended: /multipl|times|derivative of the (inside|inner)/ },
      { tag: "add-inner", heard: /(add|plus) the derivative of the (inside|inner)/, ask: "One turn of gear A turns B three turns. One turn of B turns C two. If A goes round once, how far does C go?", claim: "You add the derivative of the inside.", fix: "You multiply by it.", mended: /multipl|times/ },
    ],
    stretch: "Could you walk me through (3x + 1)² both ways: with the rule, and by expanding it?",
  },
  optimisation: {
    points: [
      { heard: /(slope|derivative|gradient|rate).{0,40}(zero|0|flat)|flat|=\s*0|equals? (zero|0)/, ask: "Standing at the very top of a hill, what's special about the ground under my feet?", got: "At a biggest or smallest value the slope is zero.", missed: "What is true of the slope at the best point." },
      { heard: /(check|test|compare|second derivative|either side|max(imum)? or (a )?min|which (one|is))|endpoint|end point|ends/, ask: "How do you know you've found the biggest and not the smallest?", got: "You check which kind of point you've found.", missed: "How to tell a biggest value from a smallest one." },
    ],
    slips: [
      { tag: "biggest-derivative", heard: /(derivative|slope) is (the )?(biggest|largest|maximum|highest)/, ask: "Where is a hill steepest: at the top, or on the way up?", claim: "The maximum is where the derivative is biggest.", fix: "It's where the derivative is zero. Biggest derivative means steepest climb.", mended: /zero|flat|0/ },
    ],
    stretch: "Can you think of a time the best answer is right at the edge?",
  },
  "related-rates": {
    points: [
      { heard: /(equation|formula|relat|connect|link).{0,80}|both change|depend/, ask: "I know how fast one thing is changing. What lets me say anything about the other?", got: "An equation connects the quantities that change.", missed: "What connects the two quantities." },
      { heard: /(differentiat|derivative|rate).{0,60}(time|t\b|both sides|dt)|with respect to t|chain rule|per (second|minute|hour)/, ask: "The equation has sizes in it, not speeds. How do I get speeds out of it?", got: "You differentiate it with respect to time.", missed: "How to turn an equation about sizes into one about rates." },
    ],
    slips: [
      { tag: "same-rates", heard: /(change|rates?|grow).{0,30}(the )?same (rate|speed|amount)|same rate/, ask: "When a balloon's radius grows by 1 cm, does its volume grow by the same amount whether it's tiny or huge?", claim: "Both quantities change at the same rate.", fix: "Their rates are linked by the equation, and usually differ.", mended: /differ|equation|not the same|depends/ },
      { tag: "plug-early", heard: /(plug|put|substitut).{0,40}(first|before).{0,30}(differentiat|derivative)/, ask: "If you've already swapped r for the number 5, what is its rate of change?", claim: "Put the numbers in before differentiating.", fix: "Differentiate first. A number has no rate of change.", mended: /differentiate first|after/ },
    ],
    stretch: "Which quantity would you write down first in a problem about a leaking tank?",
  },
};

const clean = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ");
const said = (turns: Turn[]) => turns.filter((t) => t.role === "student").map((t) => clean(t.text));
const asked = (turns: Turn[], line: string) => turns.some((t) => t.role === "classmate" && t.text === line);

/** Mix-ups still standing: said, and not put right in a later turn. */
function open(script: Script, lines: string[]) {
  return script.slips.filter((s) => {
    const at = lines.findLastIndex((l) => s.heard.test(l));
    return at >= 0 && !lines.slice(at + 1).some((l) => s.mended.test(l) && !s.heard.test(l));
  });
}

/** The classmate's next question: first about a mix-up it just heard, then about an idea that hasn't come up. */
export const classmateReply = (nodeId: string, turns: Turn[]): string => classmateTurn(nodeId, turns).reply;

/** What he asks next, and how he feels about what he just heard. */
export function classmateTurn(nodeId: string, turns: Turn[]): { reply: string; mood: Mood } {
  const script = demoClassmate[nodeId], lines = said(turns), latest = lines[lines.length - 1] ?? "";
  const slip = open(script, lines).find((s) => !asked(turns, s.ask));
  if (slip) return { reply: slip.ask, mood: "puzzled" };
  if (latest.split(" ").length < 4 && !asked(turns, SHORT)) return { reply: SHORT, mood: "curious" };
  const point = script.points.find((p) => !lines.some((l) => p.heard.test(l)) && !asked(turns, p.ask));
  if (point) return { reply: point.ask, mood: "curious" };
  return { reply: asked(turns, script.stretch) ? "I think I could have a go at the homework now. Anything I should watch out for?" : script.stretch, mood: "got it" };
}
const SHORT = "Can you say a bit more? Pretend I've never seen this before.";

/** His face while they are still explaining. The script knows the usual mix-ups and the ideas it is listening for, and nothing else. */
export function classmateGlance(nodeId: string, turns: Turn[], soFar: string): Glance {
  const script = demoClassmate[nodeId], lines = said([...turns, { role: "student", text: soFar }]);
  if (open(script, lines).length) return "puzzled";
  return script.points.every((p) => lines.some((l) => p.heard.test(l))) ? "got it" : "curious";
}

export function classmateReport(nodeId: string, turns: Turn[]): TeachReport {
  const script = demoClassmate[nodeId], lines = said(turns);
  const got = script.points.filter((p) => lines.some((l) => p.heard.test(l))), missed = script.points.filter((p) => !got.includes(p));
  const wrong = open(script, lines);
  // The same contract as the app's report: "wrong" always names a specific mix-up, "correct" never has one.
  const verdict = wrong.length > got.length ? "wrong" : wrong.length || missed.length ? "partial" : "correct";
  return {
    good: got.map((p) => p.got),
    skipped: missed.map((p) => p.missed),
    wrong: wrong.map((s) => ({ claim: s.claim, fix: s.fix, misconceptionTag: s.tag, page: 0 })),
    verdict,
    summary:
      verdict === "correct" ? "Both key ideas came through, with no mix-ups."
      : wrong.length ? "There's a mix-up to clear up before this one holds."
      : got.length ? "Part of it came through. One key idea was missing."
      : "The key ideas didn't come through yet.",
  };
}
