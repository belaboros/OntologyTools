# Statements

The statements this ontology is built from, in the user's own words, and how each one was modelled. One file per statement, `NNNN-slug.md`, numbered from `0001` in the order they were given.

Add one with `/add-statement <statement>`, `/define-term <name> [description]` or `/define-relation <name> [description]`, after picking this ontology with `/set-active-ontology`. `/change-term <name> "<change>"` and `/change-relation <from-term> "<relation>" <to-term> "<change>"` change what exists, and `/remove-relation <from-term> <relation> <to-term>` removes a relation and its UATs. They are recorded here in the same way. The steps are in the [skill](../../../.claude/skills/add-statement/SKILL.md), the file format in its [template](../../../.claude/skills/add-statement/statement-template.md).

**Save the chat** after each statement with the `bb-session-tools:save-chat-history` skill, named `ontology-acme-analytical-platform-b-v1.0-modelling` unless the session was already saved under another name. The chats in [docs/sessions/](../../../docs/sessions/README.md) are the material for improving the ontology-building skills ([idea 0020](../../../docs/ideas/0020-ontology-building-skills.md)).
