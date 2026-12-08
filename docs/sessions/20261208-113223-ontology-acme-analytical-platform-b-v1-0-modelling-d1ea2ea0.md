# Session: ontology-acme-analytical-platform-b-v1.0-modelling

- Date: 2026-12-08 11:32:23
- Session: `d1ea2ea0-71f6-4d60-873a-f99a943a42c2`
- Exported: 2026-12-08 11:44:16

## Summary

- Goal: a skill `/remove-relation <from-term> <relation> <to-term>` that lists the impacted UATs, asks for approval, then removes the relation and those UATs.
- Created the skill, with one approval before the removal, and added it to idea 0020 and the related docs.
- First use: removing "creates", "manages" and "shares" from ProductTeam to PlatformResource. The impact was shown: 2 UAT items, 3 rules and 2 definitions.
- The user then chose to move the three relations to level 4 instead of removing them (statement 0013). The two UAT questions about them are now asked at level 4 too.
- All UATs pass offline. Nothing was run live or committed.
- Open: the level 1 definitions of ProductTeam and PlatformResource still mention creating, managing and sharing. The removal step of the skill has not been used yet.

## Transcript

### User

Let's create a new skill:

/remove-relation <from-term> <relation> <to-term>

expected usage:
* the skill lists the impacted UATs
* the user approves or cancels the deletion
* the skill removes the relation and the impacted UATs.

### Claude

I'll start with the sibling skills and how idea 0020 recorded them, so the new one fits.

The editor drops layout entries for arrows that no longer exist, so the skill leaves those files alone. Now I'll write the skill and its references.

I've created [/remove-relation](.claude/skills/remove-relation/SKILL.md). I haven't run the whole skill yet. I only tried two removals by hand on copies, so your ontology is unchanged. Nothing is committed.

**How it works**
1. It finds every place in the active ontology that states the connection.
2. It tries the removal on a copy and lists the impacted UATs, the exact change and what no longer follows.
3. You approve or cancel. You can also type a change, such as "keep that UAT".
4. It removes the relation and the impacted UATs, then runs the remaining UATs offline.

**What to expect**
- **Only that connection goes.** `/remove-relation PlatformResource "owned by" ProductTeam` keeps "owned by" for PlatformService. The relation itself is deleted only when nothing uses it any more.
- **Impacted UATs include some that still pass.** In my trial of that removal, "Who owns a PlatformResource?" still passed offline, although nothing answers it any more. The skill therefore also reads the UATs that mention the relation.
- **Single UATs are removed, not whole files.** A UAT that also tests something else is marked in the list. For example, removing "shares" also hits "What does a ProductTeam use the AcmeAnalyticalPlatform for?".
- **Each removal is recorded** in `statements/`, even if you cancel. The original statement is marked as replaced or partly removed, so `/add-statement` doesn't treat it as still valid.

**Two choices I made**
- **You approve once, before the removal.** The other skills also ask afterwards, but here you have already seen the exact change.
- **There is a third option if an impacted UAT is already committed:** remove the relation in a new MAJOR version. Your version rules in [data/README.md](data/README.md) ask for this, so the skill recommends it, but you can still remove it in place. In the "b" ontology, only the UATs of statements 0001–0003 are committed so far.

I also added your request to [idea 0020](docs/ideas/0020-ontology-building-skills.md) and mentioned the skill in `CLAUDE.md`, the related READMEs, the modelling guide and `/set-active-ontology`.

### User

`/remove-relation` ProductTeam "manages" PlatformResource
/remove-relation ProductTeam "creates" PlatformResource
/remove-relation ProductTeam "shares" PlatformResource

### Claude

Active ontology: `data/ontology-acme-analytical-platform-b-v1.0`. You gave three removals. I'll handle them together, because they come from the same statement and share UATs and definitions.

## What would be removed

**The three relations:** a ProductTeam creates, manages and shares PlatformResources. They come from statement 0004, in its refined wording: "A ProductTeam uses the AcmeAnalyticalPlatform to create, manage and share PlatformResources". Nothing else uses them, so each one would disappear from the ontology completely.

### Impacted UATs: 2 of 30
Both are in `uat-statement-0004-product-team-uses-platform.yaml` and not committed yet, so no new MAJOR version is needed.

| Item | What it asks | Expected | Why impacted |
|------|--------------|----------|--------------|
| `Q1-used-for-what` | What does a ProductTeam use the AcmeAnalyticalPlatform for? | An answer naming creates, manages and shares | Fails: all three are gone, and nothing else says what the platform is used for |
| `Q2-who-can-share` | Who can share a PlatformResource? | An answer naming shares and ProductTeam | Fails: shares is gone |

The third item in that file, "A Team that uses the AcmeAnalyticalPlatform is a ProductTeam", stays and still passes. So do all the other UATs.

### Exact change in the ontology
**Removed:** this block and the same one for `:manages` and `:shares`, with the comment above the rules.

```turtle
:creates a owl:ObjectProperty ;
    rdfs:label "creates"@en ;
    skos:definition "Relates a ProductTeam to a PlatformResource that it creates by using the ACME analytical platform."@en ;
    rdfs:domain :ProductTeam ;
    rdfs:range :PlatformResource ;
    :level 1 ;
    :status :CONFIRMED .

# Whoever creates something uses the platform
[] a owl:Restriction ;
    owl:onProperty :creates ;
    owl:someValuesFrom owl:Thing ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .
```

**Definitions reworded**, because they describe the removed relations. The new wording is my proposal:

| Term | Before | After |
|------|--------|-------|
| ProductTeam | A Team that can use the ACME analytical platform to create, manage and share PlatformResources. | A Team that can use the ACME analytical platform. |
| PlatformResource | Something that a ProductTeam creates, manages or shares by using the ACME analytical platform. | Something on the ACME analytical platform that is owned by a ProductTeam. |

**Diagram:** the three arrows from ProductTeam to PlatformResource (creates, manages, shares) disappear. "PlatformResource owned by only ProductTeam" stays.

### What no longer follows
Take the team "Sales Insights" and its dashboard "Sales overview" (checked with the reasoner):
- **Today:** if Sales Insights *creates* the dashboard, it follows that Sales Insights is a ProductTeam, that it uses the platform, and that the dashboard is a PlatformResource.
- **Afterwards:** you can only say that it *owns* the dashboard. It still follows that it is a ProductTeam and *can* use the platform, but not that it actually uses it.

**The larger effect:** the ontology will no longer say what a ProductTeam uses the platform *for*. "Uses" stays, but no other rule leads to it any more.

### User

[Request interrupted by user for tool use]

Let's move these relations to level-4:
- ProductTeam "manages" PlatformResource
- ProductTeam "creates" PlatformResource
- ProductTeam "shares" PlatformResource

### Claude

Understood: nothing gets removed, and the three relations move from level 1 to level 4. I'll try that on a copy first. The two UATs ask at level 1, so I also need to see how the level affects them.
