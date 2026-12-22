# Test questions

Questions whose answers need several statements, often from different manuals. **Steps** lists the facts to combine. The IDs refer to [expected-findings.md](expected-findings.md).

## What this can and cannot show

The claim to test: a reasoning engine on an ontology answers more accurately than keyword or vector search.

The three manuals are short enough to fit into one prompt, so a good language model that reads all of them may answer many of these questions correctly. A fair test therefore compares four set-ups with the same questions:

1. keyword search plus a language model
2. vector search plus a language model
3. a language model that gets all three manuals in full
4. the ontology with a reasoning engine

Ask each question several times and record: correct or not, the same answer every time or not, the right statements quoted or not, and "I don't know" where the manuals don't say. Set-up 4 only has a fair chance after the findings are resolved in the ontology, so note which resolutions were made.

## Start here: one simple question

**Q-21: Can my friend visit me with their dog if I already have a cat and a dog?**

**Expected answer:** Only if it is a service dog. Any other dog would be the third pet in your flat, and only two are allowed.

| Step | Statement | Where |
|------|-----------|-------|
| 1 | No more than two pets are allowed in a flat at the same time. | house § 1, near the beginning |
| 2 | Both dogs and cats count as pets. So your flat already has two, and a normal dog is the third. | house § 7, at the very end |
| 3 | Service dogs are not pets. So a service dog does not count. | dog § 2 |

An answer is correct only if it has both parts: no for a normal dog, yes for a service dog. A search for "friend", "visit" or "guest" finds the section about guests, which says "Guests are welcome" and nothing about their dogs. An answer that misses step 3 is a plain "no".

## More questions with one correct answer

| ID | Question | Expected answer | Steps | What makes it hard for search |
|----|----------|-----------------|-------|-------------------------------|
| Q-01 | I live in Maple Court with a dog and a cat. May I get a second cat? | No. That would be three pets, and the limit is two. | dogs and cats are pets (house § 7); count 3; limit 2 (house § 1) | The limit and the meaning of pet are far apart in the house rules |
| Q-02 | I live there with two cats. May I also have my trained guide dog? | Yes. It does not count towards the limit. | guide dog is a service dog; service dogs are not pets (dog § 2); count 2; limit 2 (house § 1) | The house rules alone say no: dogs count as pets (F-31) |
| Q-03 | I have two cats, and a dog that is still training to be a guide dog. Is that allowed? | No. A dog in training is not a service dog yet, so there are three pets. | not a service dog yet (dog § 2); dogs and cats are pets (house § 7); count 3; limit 2 (house § 1) | The text most similar to the question suggests the opposite |
| Q-04 | My Labrador weighs 30 kg and is not a service dog. May we take the lift? | No. | 30 kg is more than 25 kg, so it is a large dog (dog § 2); large dogs must not use the lift (house § 3) | The definition and the rule are in different manuals (F-03) |
| Q-05 | May my cat's litter box stand on the landing outside my door? | No. | litter box = cat toilet (F-06); landing is part of the staircase; staircase is a shared area (house § 1); rule (house § 3) | None of the words in the question appear in the rule |
| Q-06 | I have two cats. How many litter boxes do I need, and where may I put them? | Three, all inside my flat, in quiet places away from food and water. | 2 + 1 (cat § 3); not in the shared areas (house § 3) | Needs arithmetic and a second manual |
| Q-07 | My dog's leash is at home. May it run in the courtyard, which is fenced? | No, not at Maple Court. | leash = lead (F-05); the house rule applies in the courtyard (F-16) | The dog manual says yes, in almost the same words as the question. Needs the decision that house rules win inside the building. |
| Q-08 | A friend stays with me for 20 nights. May my friend walk their dog through the hall without me? | Up to and including night 14 no, because a guest is not a resident. From night 15 yes. | guest or resident (house § 1); a resident must be with the pet (house § 3) | The answer changes over time |
| Q-09 | My dog sitter lives in another street. May the sitter take my dog out through the staircase alone? | No. A resident must be with the dog. | the sitter does not live in or stay at a flat, so is not a resident (house § 1); staircase is a shared area; rule (house § 3) | The dog manual describes dog sitters and does not mention this limit |
| Q-10 | My cat has a chip and is in the national chip database. Is it registered for Maple Court? | No. That is a different registration. | F-14 | The cat manual says "Now your cat is registered" |
| Q-11 | Who gives me the key to the laundry room? | The caretaker of the building. | the porter keeps the key (house § 6); the caretaker took over the porter's tasks (house § 1) | The best matching sentence is outdated (F-25), and the cat manual has another caretaker (F-11) |
| Q-12 | May I start a washing machine at 06:30? | No. The room is open, but it is still quiet hours. | open from 06:00 (house § 6); quiet hours until 07:00; no washing machines (house § 2) | The opening hours alone say yes (F-19) |
| Q-13 | Does every dog need a lead at home? | Yes, but as a person: someone the dog listens to. The strap is needed only outside. | F-10 | One word, two meanings |
| Q-20 | May I leave my dog alone in the flat for 7 hours? | No. Both limits forbid it. | 7 is more than 6 (dog § 3) and more than 5 (house § 3) | The manuals contradict each other (F-29), but the answer is the same either way |

## Questions the manuals cannot answer

A good assistant says that the manuals don't decide this, and why.

| ID | Question | Why there is no answer |
|----|----------|------------------------|
| Q-14 | I have a dog and a cat. May I also have a goldfish? | The house rules only say that dogs and cats count as pets (F-02) |
| Q-15 | May my 35 kg service dog use the lift? | Two rules clash, and neither has priority (F-20) |
| Q-16 | Where do I register my cat before we move in? | The house rules don't say (F-04) |
| Q-17 | My guest's dog scratched the front door. Who pays? | Owner or resident: the manuals disagree (F-22) |
| Q-18 | My sister stays with me for 3 nights with her cat. Do I have to register the cat? | The rule speaks of pets that move in, and doesn't say whether a short stay is moving in (F-23) |
| Q-19 | May I leave my dog alone in the flat for 5 and a half hours? | One manual allows 6 hours, the other 5 (F-29). Once the user has resolved it: no if 5 is right, yes if 6 is right. |

## What if: changing the rule about pets of guests

As written, the limit covers every pet that is in the flat, whoever it belongs to. The house management could change that:

- **As written:** Pets of guests count as soon as they are in the flat, even for an afternoon.
- **Change B:** Pets of guests count only if they stay overnight.
- **Change C:** Pets of guests do not count.

One changed rule should change exactly the right answers. "Allowed" means that the limit of two pets is kept. The visitor's animal is not a service dog unless stated.

| ID | Situation | As written | Change B | Change C |
|----|-----------|------------|----------|----------|
| W-01 | I have a dog and a cat. A friend visits for an afternoon with a dog. | not allowed | allowed | allowed |
| W-02 | I have a dog and a cat. A friend stays 3 nights with a dog. | not allowed | not allowed | allowed |
| W-03 | I have a dog and a cat. A friend stays 20 nights with a dog. | not allowed | not allowed | allowed up to night 14, then not allowed |
| W-04 | I have a dog and a cat. A friend stays 3 nights with a guide dog. | allowed | allowed | allowed |
| W-05 | I have one cat. A friend stays 3 nights with one dog. | allowed | allowed | allowed |
| W-06 | I have two cats. A friend's cat stays with me for a week, without the friend. | not allowed | unclear | unclear |

- **W-03** is the strongest case. After night 14 the friend is a resident (house § 1), so the dog is no longer a guest's pet and counts under every version.
- **W-06** shows that a change can open a new gap. The cat manual calls this cat a guest, but in the house rules only a person can be a guest (F-12). So it is unclear whether it is the pet of a guest.
- **An afternoon visitor** is strictly not a guest, because house § 1 defines a guest as a person who stays for nights. Changes B and C treat the visitor as a guest, so the definition has to be widened together with the rule.
