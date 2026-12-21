import { test } from "node:test";
import assert from "node:assert/strict";
import { verdictFor, verdictPrompt, verdictTopic, type Position } from "../guru.verdict.js";
import { SIGNS } from "../../gemstone/gemstone.catalogue.js";

const lagna = SIGNS[0]; // Aries: 5th lord Sun, 7th lord Venus
const at = (planet: string, house: number): Position => ({ planet, house, sign: SIGNS[house - 1] });

test("topic is found in English, Hinglish and Hindi, and kept when the user pushes", () => {
  assert.equal(verdictTopic("will I have a love marriage or not"), "love-marriage");
  assert.equal(verdictTopic("love ya arranged marriage hogi?"), "love-marriage");
  assert.equal(verdictTopic("क्या मेरा प्रेम विवाह होगा"), "love-marriage");
  assert.equal(verdictTopic("sarkari naukri milegi?"), "government-job");
  assert.equal(verdictTopic("just tell me yes or no", ["will I go abroad"]), "foreign");
  assert.equal(verdictTopic("I feel sad today", ["will I go abroad"]), null);
});

test("connected 5th and 7th lords say yes; Jupiter in the 7th alone says no", () => {
  assert.equal(verdictFor("love-marriage", [at("sun", 7), at("venus", 7), at("mars", 2), at("rahu", 3)], lagna).yes, true);
  const no = verdictFor("love-marriage", [at("sun", 2), at("venus", 3), at("jupiter", 7), at("mars", 8), at("rahu", 11)], lagna);
  assert.equal(no.yes, false);
  assert.match(no.answer, /arranged/);
});

test("without a birth time no verdict is guessed", () => {
  const out = verdictPrompt({ available: true, timeKnown: false, core: [], placements: [], notes: [], positions: [] }, "foreign");
  assert.equal(out.verdict, null);
  assert.match(out.prompt, /birth time/);
});

test("more topics are recognised, and harmful ones never get a yes or no", () => {
  assert.equal(verdictTopic("will I get married"), "marriage");
  assert.equal(verdictTopic("will I be rich"), "money");
  assert.equal(verdictTopic("meri naukri lagegi ya naukri milegi"), "job");
  assert.equal(verdictTopic("will I buy a house"), "property");
  assert.equal(verdictTopic("will I be happy"), "general");
  assert.equal(verdictTopic("will I die soon"), null);
  assert.equal(verdictTopic("will I recover from cancer"), null);
  assert.equal(verdictTopic("just tell me yes or no", ["will my divorce happen"]), null);
});

test("a general topic says yes only with support in its house", () => {
  // Aries lagna: the 7th lord is Venus.
  assert.equal(verdictFor("marriage", [at("venus", 5), at("jupiter", 1), at("saturn", 2)], lagna).yes, true);
  assert.equal(verdictFor("marriage", [at("venus", 8), at("saturn", 7), at("jupiter", 2)], lagna).yes, false);
});
