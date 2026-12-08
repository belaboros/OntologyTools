# Session: ontology-acme-analytical-platform-b-v1.0-modelling

- Date: 2026-12-08 12:02:46
- Session: `5d99cb2c-7af3-4cf3-a005-3b87d3709c45`
- Exported: 2026-12-08 12:21:21

## Summary

- Goal: define the term IDPP (Internal Developer Platform and Portal) in the ACME "b" ontology v1.0 with `/define-term`, then remove one of its relations with `/remove-relation`.
- Statement 0016 (CONFIRMED): PlatformService was a closed list of four services, so IDPP contradicted it. Alternative B was picked: extend the list with IDPP, and every ProductTeam can use IDPP, with 5 UAT items.
- Statement 0017 (CONFIRMED): the rule "every ProductTeam can use IDPP" was removed again, with 2 UAT items (S3 and S4). The model is now alternative A of statement 0016.
- Outcome: IDPP is the fifth PlatformService and part of the platform, with 3 UAT items. All 14 UAT sets pass offline.
- Open: no UAT protects the closed list, and it is not stated which PlatformTeam owns IDPP. Nothing was committed.

## Transcript

### User

`/define-term` "IDPP" "Internal Developer Platform and Portal is a PlatformService that allows self-service way of working for the users of the AcmeAnalyticalPlatform."

### Claude

The closest precedent is statement 0015 (Snowflake). I'm checking how it was handled, and which ontology is active.

Active ontology: **ACME "b" v1.0**. IDPP isn't in it under any name. I'll save the draft, then try the alternatives on copies.

The "sixth service" UAT tested its own assumption: it assumed what it claimed, so it gave True for C. I'll reword it, rerun it, and record the alternatives.

## IDPP in the ACME "b" ontology v1.0

I saved your words as a draft in [0016-idpp.md](data/ontology-acme-analytical-platform-b-v1.0/statements/0016-idpp.md). The ontology itself hasn't changed yet.

**What I understood:** IDPP is one concrete, named service, like Snowflake or AWS, so it becomes a *named individual* of the class `PlatformService`. IDPP is new to the ontology. Although its name contains "Platform", it isn't another word for the AcmeAnalyticalPlatform; it is one service of it.

### It contradicts an earlier choice
Statement 0003, extended by 0015 (Snowflake), says that AWS, Databricks, Power BI and Snowflake are **all** the PlatformServices there are:

```turtle
:PlatformService owl:equivalentClass [ owl:oneOf ( :AWS :Databricks :PowerBI :Snowflake ) ] .
```

It works like a guest list: anyone not on it isn't a guest. The reasoner confirms that a fifth service is a contradiction. So we either add IDPP to the list, open the list, or withdraw this term.

### The same in every alternative
- **Label:** "IDPP", with the synonym "Internal Developer Platform and Portal"
- **Definition:** "The Internal Developer Platform and Portal: the platform service that allows a self-service way of working for the users of the ACME analytical platform."
- **Level:** 1, like the other services
- **My addition:** the platform `consistsOf` IDPP, and IDPP is different from the other services. You didn't say this, but it holds for the other four.

### Alternatives

**A. Extend the list.** IDPP becomes the fifth service. Who it is for appears only in the definition, which people can read but the reasoner can't use.
```turtle
:PlatformService owl:equivalentClass [ owl:oneOf ( :AWS :Databricks :PowerBI :Snowflake :IDPP ) ] .
:IDPP a owl:NamedIndividual , :PlatformService .
:AcmeAnalyticalPlatform :consistsOf :IDPP .
```

**B. Extend the list, and ProductTeams can use IDPP (recommended).** This is A plus one rule. Statement 0004 says that the users of the platform are ProductTeams, so "for the users of the platform" becomes "every ProductTeam can use IDPP".
```turtle
:ProductTeam rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :canUse ; owl:hasValue :IDPP ; :level 1 ] .
```
"Can" doesn't mean "does": a team that never opens the portal is fine. That the use is *self-service* stays in the definition.

**C. Open the list.** This is A without the `owl:oneOf` rule, so there may be services nobody has listed yet.

| | A | B | C |
|---|---|---|---|
| Is a sixth service possible? | No, contradiction | No, contradiction | Open |
| Does the model know who IDPP is for? | Only as text | Yes | Only as text |
| Cost | The list changes with every new service | Same as A, plus a rule no other service has yet | Reverses your choice in 0003 and 0015 |

All three pass every existing UAT. In the diagram, IDPP becomes a fifth row of the platform grid (checked for A and B). By the editor's drawing rules, B also adds a "can use" arrow from ProductTeam; I haven't checked that in the editor.

**I recommend B** because it keeps your closed list and models both things you said: what IDPP is and who it is for.

### Proposed UATs (reasoner results)

| # | UAT | A | B | C | Protects |
|---|-----|---|---|---|---|
| 1 | What is IDPP? | pass | pass | pass | The terms exist |
| 2 | IDPP is a PlatformService. | True | True | True | Your description |
| 3 | IDPP is part of the AcmeAnalyticalPlatform. | True | True | True | The link to the platform |
| 4 | A ProductTeam can use IDPP. | Unknown | **True** | Unknown | Who IDPP is for |
| 5 | Every ProductTeam uses IDPP. | Unknown | Unknown | Unknown | "Can" is not "does" |
| 6 | There is a PlatformService other than these five. | False | False | **Unknown** | The closed list |

Applied, and all UATs pass. One quick check left: whether the editor really draws the "can use" arrow.

**IDPP** is now confirmed in the ACME "b" ontology v1.0 as statement [0016-idpp.md](data/ontology-acme-analytical-platform-b-v1.0/statements/0016-idpp.md). After the final edit, all 14 UAT sets still pass offline.

The chat is saved with a summary in [docs/sessions/](docs/sessions/20261208-120246-ontology-acme-analytical-platform-b-v1-0-modelling-5d99cb2c.md). I haven't committed anything.

**Possible next steps:**
- **Who owns IDPP:** the model says exactly one PlatformTeam does, but not which one. If it has a name, add it with `/define-term <team name>`, then connect the two with `/define-relation`.
- **Who can use the other services:** only IDPP has a "ProductTeam can use" rule so far. If it also holds for AWS, Databricks, Power BI and Snowflake, `/add-statement A ProductTeam can use every PlatformService` would cover them all.

### User

`/remove-relation` ProductTeam "can use" IDPP

### Claude

Split as: from `ProductTeam`, relation `can use`, to `IDPP`. The active ontology is ACME "b" v1.0. I'll save the request and try the removal on a copy.

The secret guard refused the recursive search, so nothing ran. I'm rerunning it with the search limited to the UAT YAML files.

## Removing: ProductTeam "can use" IDPP

**The relation in plain words:** every ProductTeam can use IDPP, whether or not it does. It comes from statement [0016](data/ontology-acme-analytical-platform-b-v1.0/statements/0016-idpp.md):

> /define-term "IDPP" "Internal Developer Platform and Portal is a PlatformService that allows self-service way of working for the users of the AcmeAnalyticalPlatform."

It is stated in one place only, the rule that alternative B added. I tried the removal on a copy, and the relation no longer follows from anything else.

### Impacted UATs: 2 items
Both are in [uat-statement-0016-idpp.yaml](data/ontology-acme-analytical-platform-b-v1.0/UAT/uat-statement-0016-idpp.yaml):

| Item | What it states | Expected | Why impacted |
|------|----------------|----------|--------------|
| `S3-product-team-can-use-idpp` | A ProductTeam can use IDPP. | True | **Fails:** the answer becomes Unknown |
| `S4-every-product-team-uses-idpp` | Every ProductTeam uses IDPP. | Unknown | **Still passes, but loses its purpose:** it protected "can use does not mean uses". Without the rule, it is Unknown because nothing connects the two. |

S4 is my judgement call. It could stay as a guard against someone later adding "every ProductTeam uses IDPP". To keep it, type "keep S4" under Other.

The other three items in that file stay, and every other UAT file still passes.

### The exact change
This goes from [ontology.owl.ttl](data/ontology-acme-analytical-platform-b-v1.0/ontology.owl.ttl):
```turtle
# Every ProductTeam can use IDPP. The level on the restriction draws it as an arrow.
:ProductTeam rdfs:subClassOf
    [ a owl:Restriction ;
      owl:onProperty :canUse ;
      owl:hasValue :IDPP ;
      :level 1 ] .
```
- **In the diagram:** the "can use value" arrow from ProductTeam to IDPP disappears. IDPP stays as a row of the platform grid.
- **What stays:** both terms, the relation `can use`, and the rule that every ProductTeam can use the *platform*.
- **IDPP's definition stays:** it still says "for the users of the ACME analytical platform". Those are your words, and they remain true as a description.

### What no longer follows
Take a ProductTeam called "Sales Insights". Today the model concludes that it can use IDPP. Afterwards that is **Unknown**, not False: the model doesn't forbid it, it just no longer says so. The model still concludes that the team can use the platform, but being able to use the whole doesn't imply being able to use each part.

The result is the same model as alternative A of statement 0016. The impacted UATs aren't committed yet, so no new major version is needed.
