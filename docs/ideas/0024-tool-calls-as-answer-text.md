# 0024 · Bug: the domain expert repeats tool calls as raw text instead of answering

- **Status:** captured
- **Scope:** TBD (mentions: domain-ai-expert)
- **Captured:** 2026-12-08
- **Spec:** _none yet_

## Original idea

> Bug report in the domain-ai-expert app.
>
> question: "I am an engineer in a PlatformTeam, can I deploy PlatformResources to PRD?"
>
> problem-1: the engine seems to get in an infinite loop
>
> the tail of the response:
> "
>
> ```text
> ["_:r :ownedBy _:t"]},{"text":"A PlatformResource is created in PRD","given":["_:r a :PlatformResource"],"claim":["_:r :createdIn :PRD"]}]</parameter> </invoke> <invoke name="check_statement"> <parameter name="parts">[{"text":"A PlatformResource can be owned by a PlatformTeam","given":["_:r a :PlatformResource","_:t a :PlatformTeam"],"claim":["_:r :ownedBy _:t"]},{"text":"A PlatformResource is created in PRD","given":["_:r a :PlatformResource"],"claim":["_:r :createdIn :PRD"]}]</parameter> </invoke> <invoke name="check_statement"> <parameter name="parts">[{"text":"A PlatformResource can be owned by a PlatformTeam","given":["_:r a :PlatformResource","_:t a :PlatformTeam"],"claim":["_:r :ownedBy _:t"]},{"text":"A PlatformResource is created in PRD","given":["_:r a :PlatformResource"],"claim":["_:r :createdIn :PRD"]}]</parameter> </invoke> <invoke name="check_statement"> <parameter name="parts">[{"text":"A PlatformResource can be owned by a PlatformTeam","given":["_:r a :PlatformResource","_:t a :PlatformTeam"],"claim":["_:r :ownedBy _:t"]},{"text":"A PlatformResource is created in PRD","given":["_:r a :PlatformResource"],"claim":["_:r :createdIn :PRD"]}]</parameter> </invoke> <invoke name="check_statement"> <parameter name="parts">[{"text":"A PlatformResource can be owned by a PlatformTeam","given":["_:r a :PlatformResource","_:t a :PlatformTeam"],"claim":["_:r :ownedBy _:t"]},{"text":"A PlatformResource is created in PRD","given":["_:r a :PlatformResource"],"claim":["_:r :createdIn :PRD"]}]</parameter> </invoke> <invoke name="check_statement"> <parameter name="parts">[{"text":"A PlatformResource can be owned by a PlatformTeam","given":["_:r a :PlatformResource","_:t a :PlatformTeam"],"claim":["_:r :ownedBy _:t"]},{
> ```
>
> "
>
> problem-2: the response is a raw text and not a formatted output.

Context (not part of the idea; written by Claude from reading the code on 2026-12-08; the bug was not reproduced):

- **Both problems have one origin:** the model wrote its tool calls as answer *text* (`<invoke name="check_statement">…`) instead of real `tool_use` blocks. The app does not run such text, count it towards the tool-call cap, or recognise it as anything but an answer, so it streams it to the chat.
- **Likely trigger (not confirmed):** the final request after the tool-call cap (default 10). In `loop` in [turn.ts](../../apps/domain-ai-expert/src/agent/turn.ts), when the calls reach the cap exactly, the next request is sent with `tool_choice: none`, but nothing tells the model that the cap is reached. The message "Not run: the tool-call cap … is reached" is sent only for calls beyond the cap. A model that still wants to check a statement may then write the call as text.
- **Why it seems endless:** it is one response repeating itself, not the app's loop. Its only limit is `maxTokens: 64000` in [model.ts](../../apps/domain-ai-expert/src/server/model.ts). There is no check for repeated or tool-call-like text.
- **Why it stays on screen:** at the output limit the turn ends with a `max_tokens` error, and [TurnView.tsx](../../apps/domain-ai-expert/src/ui/components/TurnView.tsx) keeps showing the streamed text above it.
- **Why the tests miss it:** [tool-cap.test.ts](../../apps/domain-ai-expert/test/unit/agent/tool-cap.test.ts) checks that the last request has `noTools`, but not that the model is told why, and no recording contains a tool call written as text.
- **To confirm:** ask the question live and look at the number of steps shown above the answer: 10 supports the trigger above, fewer means another one. The ontology was probably `data/ontology-acme-analytical-platform-b-v2.0/`, whose `manualTests/manualTests.yaml` lists this question as "buggy rendering".
- **Possible directions for the spec:** tell the model explicitly when the cap is reached; detect tool-call text, stop the stream and retry once or show a clear error; never show such text in the chat; a lower output limit per answer.
- **Related:** [spec 0008](../../apps/domain-ai-expert/docs/specs/0008-domain-ai-expert/spec.md) (FR-6, AC-6: the tool loop and its cap), [spec 0009](../../apps/domain-ai-expert/docs/specs/0009-readable-answers-and-reasoning-detail/spec.md) (formatted answers).

## Q&A log

<!--
Append one entry per question, oldest first. Never delete entries.

### YYYY-MM-DD · <stage: idea | spec | plan | implement | review | architecture | scaffold> · Q<n>
**Asked by:** Claude | user
**Q:** [<skill · stage>] <question exactly as asked>
**Options offered:** <list, or "free text">
**A:** <the answer, verbatim if it is the user's; a summary if it is Claude's>
**Effect:** <what changed because of it, e.g. "added FR-4 to spec">
-->
