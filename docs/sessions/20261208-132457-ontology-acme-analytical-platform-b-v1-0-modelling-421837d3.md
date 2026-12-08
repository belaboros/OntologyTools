# Session: ontology-acme-analytical-platform-b-v1.0-modelling

- Date: 2026-12-08 13:24:57
- Session: `421837d3-ecbd-43eb-b281-b29b04c9e760`
- Exported: 2026-12-08 13:33:45

## Summary

- Goal: show in the ACME "b" ontology v1.0 that the whole platform is owned by PlatformTeams, with an "owned by" arrow.
- The requested direction (PlatformTeam → platform) would have said that the platform owns the team, so the arrow runs from AcmeAnalyticalPlatform to PlatformTeam.
- Decision: option A of four. The platform is owned by one or more PlatformTeams, and by nothing else. `:ownedBy` is reused.
- Outcome: statement 0020 is CONFIRMED, with 3 UATs. All 16 UAT sets pass offline.
- Open: which PlatformTeams own the platform, and whether owning a PlatformService makes a team one of them.

## Transcript

### User

I would like to see an arrow from PlatformTeam (class) to AcmeAnalyticalPlatform (Thing) called "owned by".

to represent that the PlatformServices (and the whole AcmeAnalyticalPlatform) are owned by PlatformTeams.

What are the options?

### Claude

I'll check how the ontology models these today and what the diagram can draw.

I'll try the two realistic models on a scratch copy, checking both the arrows and the conclusions.

**The direction needs to change first.** An arrow PlatformTeam → AcmeAnalyticalPlatform called "owned by" would say that the *team* is owned by the *platform*. For your meaning it is one of these:

- AcmeAnalyticalPlatform → PlatformTeam, "owned by"
- PlatformTeam → AcmeAnalyticalPlatform, "owns"

The PlatformServices half is already there: statement 0011 says each service is owned by exactly one PlatformTeam, and the diagram draws it. Only the platform as a whole is missing.

## Options

I tried A and B on a scratch copy. Both draw the arrow at level 1 and pass all existing UATs.

**A. The platform is owned by PlatformTeams (recommended)**

```turtle
:AcmeAnalyticalPlatform a
    [ a owl:Restriction ; owl:onProperty :ownedBy ; owl:allValuesFrom :PlatformTeam ] ,
    [ a owl:Restriction ; owl:onProperty :ownedBy ;
      owl:minQualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :PlatformTeam ] .
```

- **Arrow:** AcmeAnalyticalPlatform → PlatformTeam, "owned by only"
- **Meaning:** it has one or more owners, and every owner is a PlatformTeam.
- **Left open:** whether a particular PlatformTeam is one of the owners.

**B. Every PlatformTeam owns the platform**

```turtle
:PlatformTeam rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :owns ; owl:hasValue :AcmeAnalyticalPlatform ; :level 1 ] .
```

- **Arrow:** PlatformTeam → AcmeAnalyticalPlatform, "owns value"
- **Meaning:** all PlatformTeams own the whole platform together, even one that owns no service.
- **Left open:** whether someone else, such as a ProductTeam, owns it too.

**C. Both A and B:** the owners are exactly the PlatformTeams. This is the most complete, but it draws two arrows for one idea.

**D. Derive it: whoever owns a PlatformService co-owns the platform.** This would need a separate relation such as "co-owns", because OWL 2 DL doesn't allow a derived `:owns` together with your "exactly one owner" rules. The rule itself also draws no arrow, so it doesn't give you what you asked for.

In A and B, the editor adds "only" or "value" to the label. A plain "owned by" would need a change to the diagram editor, with its own spec.

## Recommendation

I'd pick **A**. It matches your sentence, keeps your "owned by" label, and follows the same pattern as PlatformService and PlatformResource. Choose B if you want the arrow to start at PlatformTeam and every PlatformTeam really is a co-owner.

**[Claude]** Is every PlatformTeam automatically a co-owner of the whole platform (B or C), or is the platform just owned by one or more PlatformTeams (A)?

Nothing in the repo has changed. Once you choose, I can add it through `/define-relation`, with a statement file and UATs.

### User

Let's implement option A.
