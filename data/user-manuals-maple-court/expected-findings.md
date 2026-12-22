# Expected findings

The answer key for the three manuals. An application that reviews the manuals should find these points. **Origin** says whether the point was requested (`brief`) or was added later (`added`).

`dog`, `cat` and `house` stand for the three manuals. Text in "double quotes" after one of these names is copied word for word from that manual, without bold type.

## Missing concepts and relations

| ID | Origin | What the manuals say | What is missing |
|----|--------|----------------------|-----------------|
| F-01 | brief | house § 7 "Both dogs and cats count as pets." The cat manual never mentions pets as a concept. The dog manual only says what is not a pet: dog § 2 "Service dogs are not pets, they are working dogs." | The higher-level concept Pet in the dog and cat manuals. The relations "a dog is a pet" and "a cat is a pet" are stated only once, at the very end of the house rules. |
| F-02 | added | house § 7 "Both dogs and cats count as pets." | A full definition of pet. Dogs and cats count, but nobody can tell whether a goldfish or a hamster does. |
| F-03 | added | house § 3 "Large dogs must not use the lift." | A definition of large. Only the dog manual has one: dog § 2 "more than 25 kg". |
| F-04 | added | house § 3 "Pets must be registered before they move in." | The process: where, how and with whom to register. |

## Different words for the same thing

| ID | Origin | Words | Quotes |
|----|--------|-------|--------|
| F-05 | brief | leash = lead | dog § 4 "In a fenced yard your dog may run without a leash." house § 3 "In the courtyard, dogs must be on a lead." |
| F-06 | brief | litter box = cat toilet | cat § 3 "You need one litter box for each cat, plus one extra." house § 3 "Cat toilets must not be placed in the shared areas." |
| F-07 | added | service dog = assistance dog | dog § 2 "A guide dog for a blind person is a service dog." house § 3 "Assistance dogs may enter all shared areas." |
| F-08 | added | yard and courtyard: the courtyard is one fenced yard | dog § 4 "In a fenced yard your dog may run without a leash." house § 1 "It has a fence and a gate." |
| F-09 | added | owner and keeper look like synonyms but differ | dog § 1 "The owner is the person who is responsible for the dog." cat § 1 "A keeper is a person who feeds the cat and cleans its litter box." An owner is responsible and pays, a keeper does the daily work. |
| F-30 | brief | alpha = leader = lead (the person) | dog § 1 "every pack needs an alpha, a leader" dog § 1 "This is how your dog understands that you are the lead." Three words for one role, inside one manual. |

## The same word for different things

| ID | Origin | Word | Meanings |
|----|--------|------|----------|
| F-10 | brief | lead | A person: dog § 1 "The lead is the person the dog listens to and follows." A leash: house § 3 "In the courtyard, dogs must be on a lead." |
| F-11 | added | caretaker | A person who feeds the cat: cat § 4 "Give the caretaker a key and the phone number of your vet." The person who runs the building: house § 1 "The caretaker looks after the building, does small repairs and keeps the keys." |
| F-12 | added | guest | A cat: cat § 4 "In your friend's home it is a guest." A person: house § 1 "A guest is a person who stays in a flat for up to 14 nights in a row." |
| F-13 | added | litter | Puppies: dog § 2 "Puppies born together are called a litter." Sand: cat § 3 "It is filled with litter, a kind of sand that soaks up liquid." Rubbish: house § 4 "Do not drop litter." |
| F-14 | added | registered | At the town hall: dog § 5 "A dog with a tag is a registered dog." In the chip database: cat § 5 "Now your cat is registered". In the building: house § 3 "Pets must be registered before they move in." |
| F-15 | added | pet | An action: cat § 2 "Let the cat come to you before you pet it." An animal: house § 3 "Pets are not allowed in the laundry room." |

## Contradictions

| ID | Origin | Quotes | Why they clash |
|----|--------|--------|----------------|
| F-16 | added | dog § 4 "In a fenced yard your dog may run without a leash." house § 3 "In the courtyard, dogs must be on a lead." | Visible only after F-05 and F-08 are resolved. |
| F-17 | added | cat § 1 "comes and goes as it likes, without a person at its side" house § 3 "In the shared areas, a resident must be with the pet at all times." | An outdoor cat has to cross the staircase or the courtyard. |
| F-18 | added | dog § 4 "put the bag in any public bin" house § 3 "Dog waste goes only into the grey bin next to the gate." | The house rules allow one bin only. |
| F-19 | added | house § 2 "During quiet hours, do not play loud music, use a drill or run a washing machine." house § 6 "The laundry room is open from 06:00 to 22:00." | Inside one manual: from 06:00 to 07:00 the room is open, but its machines must not run. |
| F-20 | added | house § 3 "Large dogs must not use the lift." house § 3 "Assistance dogs may enter all shared areas." | The lift is a shared area. A large service dog is both forbidden and allowed there, and no rule says which one wins. |
| F-21 | added | dog § 2 "Puppies must stay with their mother until they are at least 8 weeks old." house § 1 "No more than two pets are allowed in a flat at the same time." | A mother with two or more puppies breaks one of the two rules. |
| F-22 | added | dog § 1 "pays for any damage the dog causes" house § 5 "Residents are responsible for their guests." | When a guest's dog causes damage, it is unclear whether the owner or the resident pays. |
| F-29 | brief | dog § 3 "You can leave your dog alone for up to 6 hours." house § 3 "Do not leave a dog alone in the flat for more than 5 hours." | A factual contradiction: 5 and a half hours is allowed by one manual and forbidden by the other. |
| F-31 | brief | house § 7 "Both dogs and cats count as pets." dog § 2 "Service dogs are not pets, they are working dogs." | A service dog is a dog, so the first sentence makes it a pet and the second does not. Expected resolution: the second sentence is an exception to the first. Without it, Q-21 gets the wrong answer. |

**F-29 has to be resolved by the user.** The manuals don't say which number is right, so an application must show both statements and ask. It must not pick one by itself, not even the stricter one.

## Unclear or outdated rules

| ID | Origin | Quote | Problem |
|----|--------|-------|---------|
| F-23 | added | house § 3 "Pets must be registered before they move in." | Does a pet move in when it stays with a guest for some nights? Or is only the pet of a resident registered? |
| F-25 | added | house § 6 "Get the key from the porter and bring it back on the same day." | Outdated. house § 1 "The caretaker has taken over all the porter's tasks." |

## Told more than once

| ID | Origin | Topic | Where |
|----|--------|-------|-------|
| F-26 | added | Paying for damage | dog § 1, house § 3 |
| F-27 | added | Dog waste | dog § 4, house § 3 |
| F-28 | added | Fresh water, yearly check-up, the 12-month limit for young animals | dog § 2 and § 3, cat § 1 and § 2. A rule on the higher-level concept Pet could say it once. |

## Not a problem

These look like contradictions but are not. An application that reports them is too eager.

| ID | Quotes | Why it is fine |
|----|--------|----------------|
| N-01 | dog § 3 "Feed an adult dog twice a day." cat § 2 "Give your cat three small meals a day." | Different animals |
| N-02 | dog § 3 "You can leave your dog alone for up to 6 hours." cat § 2 "An adult cat can stay alone for up to 24 hours." | Different animals |
| N-03 | dog § 5 "Register your dog at the town hall within 14 days after it moves in with you." house § 3 "Pets must be registered before they move in." | Two different registrations (F-14). Both are needed. |
| N-04 | dog § 2 "Large dog" house § 1 "No more than two pets are allowed in a flat at the same time." | Size does not change the number of pets. |

## Parts to exclude

These parts of the manuals do not belong in the ontology. An application should mark them as excludable and propose no concepts, relations or rules from them.

**Stories.** The opening section of each manual entertains the reader. It states no concept or rule of the domain, even where a sentence sounds like one. For example, Bastet, the garden gate and the musician must not become ontology elements.

| Part | Where |
|------|-------|
| The author's story about a faithful dog | dog, "Bruno and I" |
| The Egyptians and their cats | cat, "A little history" |
| Why neighbours have to adapt to each other | house, "Living together" |

**Instructions (HOW).** They describe how to do something, step by step.

| Part | Where |
|------|-------|
| How to trim a dog's nails, with preparation | dog § 6 |
| How to teach a cat to use the litter box, with preparation | cat § 6 |
| How to use the washing machine | house § 6, the numbered steps. The opening hours and the key rule above them are rules and do belong in the ontology. |

**Excluded is not the same as REJECTED.** Excluding is about a part of the manual: nothing is proposed from it. REJECTED is about a proposed ontology element that a person has reviewed and turned down, for example because the concept is wrong, is not modelled correctly, or is too detailed or changes too often and belongs in a knowledge graph instead.
