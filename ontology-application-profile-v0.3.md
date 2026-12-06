# Ontology Application Profile

Version: 0.3

## 1. 目的

研究・調査プロジェクトで使用する用語の意味、概念の階層構造、および概念間の意味的関係を、人間とLLMの間で共有するためのオントロジーを管理する。

Glossary、Taxonomy、Ontologyに相当する情報を相互に整合した概念体系として管理する。これらを単一のTurtleファイルにまとめても、用途や規模に応じて複数のファイルまたは成果物に分けてもよい。成果物の構成は本プロファイルでは規定しない。

## 1.1. 概念整理の方法論

概念体系の新規構築、拡張、レビュー、リファクタリングには、既存の [ontology-skills の ontology-building Skill](https://github.com/mgillett43/ontology-skills/tree/main/plugins/ontology-building/skills/ontology-building) を使用する。概念整理の手順、モデリング上の判断基準、品質評価の方法は原則として同Skillに委ねる。

本書は、同Skillを研究・調査プロジェクトで使用する際の定義範囲、Application Profile、およびプロジェクト固有の記述規則を規定する。同Skillが複数の実装方法を許容する場合や本書と異なる方法を提示する場合は、本書の規定を優先する。Skillの一般的な方法論を本書に重複して記載しない。

## 2. 定義範囲

管理対象は、概念と関係の定義（スキーマレベル）に限定する。

- 概念（Class）：対象領域に存在する事物、事象、状態、性質などの種類。
- 関係（Property）：個体間、または個体と値の間に成立する関係の種類。
- 概念および関係の名称、自然言語による定義、補足情報、出典。
- 概念および関係の階層構造。
- 概念間の意味的関係およびその論理的性質。

個体（Individual）、個別の観測値、実験結果、個体間の関係などの事実データは、本プロファイルによる概念定義の管理対象外とする。これらを `_knowledges/` 内に別途Turtleで記述することは妨げない。ただし、概念の理解を助ける自然言語の例示は記述してよい。

概念体系はLightweight Ontologyを基本とし、複雑な論理推論や網羅的な公理化を目的としない。

## 3. Application Profile

### 3.1. 基本方針

- データモデルにはRDFを採用し、記述形式にはTurtleを採用する。
- RDF・RDFSの語彙で意図する意味を十分に表現できる場合は、それらを優先する。
- RDF・RDFSでは表現できない意味、または区別できない意味には、SKOS・OWLの標準語彙を使用する。
- OWL対応ツールとの互換性、およびプロパティの種類の明確化のため、クラスとプロパティの宣言にはOWLの語彙を使用する。
- メタデータにはDublin Core Termsを必要に応じて使用する。
- 同じ意味の情報を複数の語彙で重複して記述しない。
- 標準語彙で表現可能な意味について独自の語彙を定義しない。ただし、対象領域固有の概念・関係は独自のIRIで定義する。

### 3.2. 名前空間

| Prefix | Namespace IRI |
|---|---|
| `rdf:` | `http://www.w3.org/1999/02/22-rdf-syntax-ns#` |
| `rdfs:` | `http://www.w3.org/2000/01/rdf-schema#` |
| `owl:` | `http://www.w3.org/2002/07/owl#` |
| `skos:` | `http://www.w3.org/2004/02/skos/core#` |
| `dcterms:` | `http://purl.org/dc/terms/` |
| `xsd:` | `http://www.w3.org/2001/XMLSchema#` |
| `:` | プロジェクト固有の名前空間 |

### 3.3. 宣言

| 定義対象 | 語彙 | 使用規則 |
|---|---|---|
| 型の宣言 | `rdf:type` | Turtleでは `a` と記述してよい |
| オントロジー | `owl:Ontology` | オントロジー自体の宣言 |
| 概念 | `owl:Class` | 概念の宣言 |
| 個体間の関係 | `owl:ObjectProperty` | 関係の宣言 |
| 個体と値の関係 | `owl:DatatypeProperty` | 値を取る関係の宣言 |
| 注釈プロパティ | `owl:AnnotationProperty` | 注釈用語彙の宣言 |

### 3.4. Glossary（名称・意味）

| 定義対象 | 語彙 | 必須性 |
|---|---|---|
| 正式名称 | `skos:prefLabel` | 必須 |
| 別名・略称 | `skos:altLabel` | 任意 |
| 意味の定義 | `skos:definition` | 必須 |
| 補足説明 | `rdfs:comment` | 任意 |
| 使用例 | `skos:example` | 任意 |
| 適用範囲 | `skos:scopeNote` | 任意 |

正式名称と別名、定義と補足説明を区別するため、対応するSKOS語彙を採用する。正式名称を `rdfs:label` に重複記述しない。なお、SKOSの下位プロパティ関係を推論しないツールでは、表示時に変換が必要になることがある。

### 3.5. Taxonomy（階層構造）

| 定義対象 | 語彙 |
|---|---|
| クラスの包含関係 | `rdfs:subClassOf` |
| プロパティの包含関係 | `rdfs:subPropertyOf` |

階層構造は厳密な包含関係として定義する。柔軟なトピック分類を表す `skos:broader`、`skos:narrower` は本プロファイルでは使用しない。

### 3.6. Ontology（意味的関係）

| 定義対象 | 語彙 |
|---|---|
| 関係の主語の型 | `rdfs:domain` |
| 関係の目的語の型 | `rdfs:range` |
| 逆方向の関係 | `owl:inverseOf` |
| クラスの同値性 | `owl:equivalentClass` |
| プロパティの同値性 | `owl:equivalentProperty` |
| クラスの排他性 | `owl:disjointWith` |
| 関係の対称性 | `owl:SymmetricProperty` |
| 関係の非対称性 | `owl:AsymmetricProperty` |
| 関係の推移性 | `owl:TransitiveProperty` |
| クラスに固有の関係の存在・値域 | `owl:Restriction`、`owl:onProperty`、`owl:someValuesFrom`、`owl:allValuesFrom`（`rdfs:subClassOf` と併用） |

論理的性質および制限公理は、その意味を明示する必要がある場合のみ使用する。上記以外の複雑なOWL公理は初期プロファイルの対象外とする。

### 3.7. Metadata（管理情報）

| 定義対象 | 語彙 |
|---|---|
| 定義の出典 | `dcterms:source` |
| 参考資料 | `rdfs:seeAlso` |
| 作成者 | `dcterms:creator` |
| 作成日時 | `dcterms:created` |
| 更新日時 | `dcterms:modified` |
| 変更内容 | `skos:changeNote` |
| 廃止 | `owl:deprecated` |

管理情報は任意とする。ただし、既存資料に依拠して定義する場合は出典を記録する。

## 4. 記述規則

### 4.1. 識別子と名称

- 各概念および独自プロパティに一意かつ安定したIRIを付与する。名前空間の割当てとプロジェクト間の参照は第5節に従う。
- IRIのローカル名はクラスでは英語のPascalCase、プロパティでは英語のcamelCaseを基本とする。
- 表示名称の変更のみを理由としてIRIを変更しない。
- 各概念および独自プロパティに、正式名称と定義を少なくとも一つ付与する。
- 正式名称は言語ごとに一つとする。同じ言語の正式名称と別名を重複させない。
- 名称、定義、補足説明、使用例などの自然言語リテラルには言語タグを付与する。

### 4.2. 意味の定義

- 定義の内容および妥当性の判断は ontology-building Skill に従う。
- 定義、補足説明、使用例、適用範囲はそれぞれ対応する語彙で記述する。
- プロジェクト固有の意味で用語を使用する場合は、その適用範囲を明示する。
- 同じ概念に複数の名称がある場合は `skos:altLabel` を使用する。異なる概念の識別は ontology-building Skill の判断基準に従う。

### 4.3. 階層構造

- `rdfs:subClassOf` は、下位クラスのすべての個体が上位クラスにも属する場合にのみ使用する。
- `rdfs:subPropertyOf` は、下位プロパティが成立するすべての組について上位プロパティも成立する場合にのみ使用する。
- 階層は直接の上位概念・上位プロパティを基本として記述し、推論可能な間接関係は重複して記述しない。
- 階層構造の妥当性は ontology-building Skill に従って評価する。

### 4.4. 意味的関係

- 階層関係以外の意味的関係は、適切な既存プロパティを再利用するか、対象領域固有のプロパティとして定義する。
- 独自プロパティには名称と自然言語による定義を付与する。
- `owl:ObjectProperty` と `owl:DatatypeProperty` を区別する。
- 関係の主語・目的語の型が、そのプロパティのすべての使用に共通する場合は `rdfs:domain`・`rdfs:range` で定義する。
- domain・rangeは型の推論公理であり、入力制約ではない。複数指定は原則として型の交差を意味する。
- 特定のクラスの個体について成立する関係は、必要に応じてOWL制限公理で記述する。クラスを主語・目的語としてObjectPropertyで直接結び付けない。
- `owl:someValuesFrom` は該当する関係先が少なくとも一つ存在することを表し、`owl:allValuesFrom` は存在を要求せず、存在する関係先の型を限定する。
- 同値性、排他性、逆方向、対称性、非対称性、推移性などの公理は、一般的に成立することが確認できる場合のみ記述する。
- OWLの公理をデータの必須入力や入力値の検証規則として扱わない。

### 4.5. 管理と変更

- ファイルや成果物を分割する場合も、同一概念・関係には同一の識別子を使用し、名称・定義・階層・関係の整合性を維持する。
- 概念体系の追加・変更・レビュー・再構成は ontology-building Skill に従う。個体を用いる検証手順は、必要に応じて例示または一時的な検証データとして実施し、管理対象には含めない。
- 採用語彙を追加・変更する場合は、本Application Profileを改訂する。
- 本プロファイルの必須項目などの検証は、必要に応じてSHACLで実装する。SHACLの検証定義はオントロジー本体とは区別し、知識として解釈されない場所に管理する。

## 5. Knowledge管理への適用

### 5.1. 配置と適用範囲

オントロジーは研究・調査活動によって獲得された概念的知識であり、他の知識と同様に、管理するプロジェクトの `_knowledges/` に配置する。専用の予約ディレクトリ `_ontology/` は設けない。

ファイル数、ファイル名、Glossary・Taxonomy・Ontologyの分割方法は固定しない。概念定義と個体情報を同じファイルに記述することも妨げない。ただし、本プロファイルが規定するのは概念と関係の定義であり、個体情報の記述規則は別途定める。

### 5.2. 継承と利用（Inheritance）

プロジェクトは階層構造を持つ。作業開始時に、作業対象プロジェクトおよびそのすべての祖先プロジェクトの `_knowledges/` に属する `.ttl` ファイルをすべて読み込む。子孫・兄弟プロジェクトの知識は暗黙的には取り込まない。

読み込んだRDFグラフを統合的に解釈し、そこで定義された語彙、用語の意味、階層構造、意味的関係に従って情報の解釈、推論、成果物の作成を行う。一般的な用語の意味とプロジェクト内の定義が異なる場合は、当該プロジェクトの定義を優先する。ただし、資料中の原文や外部の定義を改変してはならない。

各ファイルの接頭辞はそのファイル内で解決し、概念の同一性は完全なIRIに基づいて判断する。接頭辞やローカル名の一致を同一概念の根拠としない。

祖先からの継承はKnowledge管理のスコープ規則によって行うため、内部の継承に `owl:imports` の記述を必須としない。外部ツールで独立して利用する必要がある場合は、別途明示的な取り込み方法を整備してよい。

### 5.3. 名前空間

- 各プロジェクトは固有かつ安定した名前空間を持つ。
- 新たな概念およびプロパティは、それを管理するプロジェクトの名前空間に定義する。
- 既存の概念およびプロパティを利用する場合は、そのIRIを参照する。
- プロジェクトの移動、ディレクトリ名の変更、表示名称の変更によって既存のIRIを変更しない。

### 5.4. 拡張（Extension）

- 新たな概念またはプロパティを定義する前に、現在のプロジェクトおよび祖先プロジェクトに同等の定義が存在しないか確認する。識別子だけでなく名称、定義、階層構造、意味的関係を比較する。
- 同等の定義が存在する場合は、新たな定義を作成せず既存のIRIを再利用する。
- 既存の概念を特殊化する場合は、意味的に妥当であれば下位クラスや下位プロパティとして定義する。
- 子プロジェクトによる拡張は、祖先プロジェクトで定義された概念および関係の意味を変更してはならない。祖先の語彙に関する新たな公理が既存の意味を意図せず変更しないか確認する。

この拡張方針は保守的拡張（Conservative Extension）の考え方を参考にした運用原則であり、形式的な保守的拡張の証明を必須とするものではない。

### 5.5. 衝突の解消（No Shadowing）

オントロジーには子プロジェクトによる暗黙的なシャドーイングを適用しない。RDFグラフの統合は同一IRIに関する記述の追加であり、後から読み込んだ定義による上書きではない。

| 状況 | 対応 |
|---|---|
| 同一の概念が複数のIRIで定義されている | 意味を比較し、既存の適切なIRIへの統一を提案する |
| 同じIRIに異なる定義が存在する | 管理元の定義を確認し、矛盾する記述の修正を提案する |
| 同じ名称で意味が異なる | 異なるIRIを維持し、名称や適用範囲によって識別可能にする |
| 祖先の定義が不十分または誤っている | 定義を管理するプロジェクトへの変更を提案する |
| 子プロジェクト固有の異なる意味が必要 | 新たなIRIで概念を定義し、既存概念との違いを明示する |
| 論理的な矛盾が存在する | 矛盾する公理を特定し、解消を提案する |

未定義の概念や衝突を発見した場合は明示し、既存の定義を暗黙に変更しない。解消されていない衝突が作業結果に影響する場合は、その箇所を特定して判断を保留するか、明示した仮定の下で暫定的に作業する。

自然言語による定義の衝突や意味の重複は、IRIの検査やOWL推論だけでは検出できないため、人間またはLLMによる意味の比較も行う。

### 5.6. 知識の還元（Promotion）

子プロジェクトで獲得した概念的知識が祖先プロジェクトの対象範囲にも適用できると判明した場合は、祖先プロジェクトへの還元を提案する。還元する定義が、その祖先プロジェクトから参照可能な知識だけで成立することを確認する。

還元時は既存のIRIの維持を基本とする。IRIを変更する必要がある場合は、影響する参照を調査し、参照の移行と定義の変更を整合的に実施する。旧IRIと新IRIの対応は、意味的に妥当な場合に限り明示する。

### 5.7. 構築・更新と通常作業の責務分担

通常の研究・調査作業では、第5.2節に従ってTurtleファイルを読み込み、その概念体系に従う。通常作業のたびに ontology-building Skill を実行する必要はない。

概念体系の新規構築、拡張、レビュー、リファクタリングには ontology-building Skill を使用し、本Application Profileに従う。新規定義や変更の際は、祖先から継承した概念体系との整合性を確認する。祖先の定義を変更する場合は、影響を受ける子孫プロジェクトも確認する。

名前空間の具体的な発行方式、およびIRI移行の詳細な手順は現時点では規定しない。論理的整合性の機械検証やLLMによる遵守の実行検証も別途行う。

## 6. 記述例

以下は架空の材料研究プロジェクトにおける記述例であり、実際の材料科学の標準定義を示すものではない。

```turtle
@prefix : <https://example.org/research/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix skos: <http://www.w3.org/2004/02/skos/core#> .

<https://example.org/research/> a owl:Ontology .

skos:prefLabel a owl:AnnotationProperty .
skos:altLabel a owl:AnnotationProperty .
skos:definition a owl:AnnotationProperty .

:Process a owl:Class ;
    skos:prefLabel "工程"@ja ;
    skos:definition "対象に対して実施する一連の操作"@ja .

:Sample a owl:Class ;
    skos:prefLabel "試料"@ja ;
    skos:definition "実験または観測の対象となる物質の一部"@ja .

:Firing a owl:Class ;
    skos:prefLabel "焼成"@ja ;
    skos:prefLabel "Firing"@en ;
    skos:definition "試料を加熱して物理的または化学的変化を生じさせる工程"@ja ;
    rdfs:subClassOf :Process , [
        a owl:Restriction ;
        owl:onProperty :actsOn ;
        owl:someValuesFrom :Sample
    ] .

:actsOn a owl:ObjectProperty ;
    skos:prefLabel "処理対象とする"@ja ;
    skos:definition "工程が試料に対して操作を施す関係"@ja ;
    rdfs:domain :Process ;
    rdfs:range :Sample .
```

## 7. 参照規格・方法論

- [ontology-skills](https://github.com/mgillett43/ontology-skills)

- [RDF 1.1 Concepts and Abstract Syntax](https://www.w3.org/TR/rdf11-concepts/)
- [RDF Schema 1.1](https://www.w3.org/TR/rdf-schema/)
- [OWL 2 Web Ontology Language Structural Specification](https://www.w3.org/TR/owl2-syntax/)
- [SKOS Simple Knowledge Organization System Reference](https://www.w3.org/TR/skos-reference/)
- [DCMI Metadata Terms](https://www.dublincore.org/specifications/dublin-core/dcmi-terms/)
- [Shapes Constraint Language (SHACL)](https://www.w3.org/TR/shacl/)
