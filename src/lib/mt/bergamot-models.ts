// Generado por scripts/mt-catalog.ts a partir del registro de Mozilla (2026-12-02T00:45:38Z). No editar a mano.
// Modelos de Firefox Translations (Bergamot), de Mozilla, MPL-2.0. Cada par va al inglés o desde él;
// los demás pasan por el inglés. Ficheros comprimidos (gzip): [modelo, lista léxica, vocabularios…].

export const BERGAMOT_BASE = "https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data";

export interface BergamotModel {
  pair: string; from: string; to: string; arch: string; comet?: number;
  /** SHA-256 del modelo descomprimido. */
  modelSha256: string;
  files: { path: string; size: number }[];
}

export const BERGAMOT_MODELS: BergamotModel[] = [
 {
  "pair": "af-en",
  "from": "af",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8831,
  "modelSha256": "d43baa7ab565a6cdc2bc230a4ab6fcaf7b4a871e53e42cc7128e55871ef36086",
  "files": [
   {
    "path": "models/af-en/next26_HIyjLJaNReijN0eJouAJBw/exported/model.afen.intgemm.alphas.bin.gz",
    "size": 23479680
   },
   {
    "path": "models/af-en/next26_HIyjLJaNReijN0eJouAJBw/exported/lex.50.50.afen.s2t.bin.gz",
    "size": 2133684
   },
   {
    "path": "models/af-en/next26_HIyjLJaNReijN0eJouAJBw/exported/vocab.afen.spm.gz",
    "size": 408581
   }
  ]
 },
 {
  "pair": "ar-en",
  "from": "ar",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8597,
  "modelSha256": "7b7af0282dc5f4d8805b9a298c2fa828967e3f09ca10f1942ebeea0b2cfc12fa",
  "files": [
   {
    "path": "models/ar-en/retrain_base-memory_X9fDxFreTOCslPKzb1CXTg/exported/model.aren.intgemm.alphas.bin.gz",
    "size": 23224456
   },
   {
    "path": "models/ar-en/retrain_base-memory_X9fDxFreTOCslPKzb1CXTg/exported/lex.50.50.aren.s2t.bin.gz",
    "size": 2259861
   },
   {
    "path": "models/ar-en/retrain_base-memory_X9fDxFreTOCslPKzb1CXTg/exported/vocab.aren.spm.gz",
    "size": 416700
   }
  ]
 },
 {
  "pair": "be-en",
  "from": "be",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8041,
  "modelSha256": "bd7148a6eef3df7d631f4ad1ebc01cd5770404a224c3c35eb54a901ac5340563",
  "files": [
   {
    "path": "models/be-en/next26-distil-bt_XYnREECUTc2uO371KfMnkA/exported/model.been.intgemm.alphas.bin.gz",
    "size": 22664530
   },
   {
    "path": "models/be-en/next26-distil-bt_XYnREECUTc2uO371KfMnkA/exported/lex.50.50.been.s2t.bin.gz",
    "size": 2182133
   },
   {
    "path": "models/be-en/next26-distil-bt_XYnREECUTc2uO371KfMnkA/exported/vocab.been.spm.gz",
    "size": 435603
   }
  ]
 },
 {
  "pair": "bg-en",
  "from": "bg",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8719,
  "modelSha256": "78f7e6e1435cc2d4a29cf597f493187fe29ddb9ce9d3766c287e2e6d37052d01",
  "files": [
   {
    "path": "models/bg-en/retrain_hr_WvwHu4k6TgmJ2YTvL4Mu2g/exported/model.bgen.intgemm.alphas.bin.gz",
    "size": 22399269
   },
   {
    "path": "models/bg-en/retrain_hr_WvwHu4k6TgmJ2YTvL4Mu2g/exported/lex.50.50.bgen.s2t.bin.gz",
    "size": 2187053
   },
   {
    "path": "models/bg-en/retrain_hr_WvwHu4k6TgmJ2YTvL4Mu2g/exported/vocab.bgen.spm.gz",
    "size": 434940
   }
  ]
 },
 {
  "pair": "bn-en",
  "from": "bn",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8547,
  "modelSha256": "14c1d9e92918e8d04cb0ed351ae386c3b5d5c62a6dc601d9515f4c7e6c2a3a56",
  "files": [
   {
    "path": "models/bn-en/h1-2025_XcpBlhA1SyOJCH2UzoIMyQ/exported/model.bnen.intgemm.alphas.bin.gz",
    "size": 12665857
   },
   {
    "path": "models/bn-en/h1-2025_XcpBlhA1SyOJCH2UzoIMyQ/exported/lex.50.50.bnen.s2t.bin.gz",
    "size": 2264284
   },
   {
    "path": "models/bn-en/h1-2025_XcpBlhA1SyOJCH2UzoIMyQ/exported/vocab.bnen.spm.gz",
    "size": 437571
   }
  ]
 },
 {
  "pair": "ca-en",
  "from": "ca",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8777,
  "modelSha256": "b7f9c70823052f60c257eb1c4eff893abea3648aa9d1c23c8774e1e5ef061434",
  "files": [
   {
    "path": "models/ca-en/target-side-dedup_xxxxxxxxRxSxxxxxxxxxxA/exported/model.caen.intgemm.alphas.bin.gz",
    "size": 22787743
   },
   {
    "path": "models/ca-en/target-side-dedup_xxxxxxxxRxSxxxxxxxxxxA/exported/lex.50.50.caen.s2t.bin.gz",
    "size": 2257590
   },
   {
    "path": "models/ca-en/target-side-dedup_xxxxxxxxRxSxxxxxxxxxxA/exported/vocab.caen.spm.gz",
    "size": 409662
   }
  ]
 },
 {
  "pair": "cs-en",
  "from": "cs",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8748,
  "modelSha256": "c815273b31074492eaab0ccd78d33d7ac16f94088707ab2492abaedcb9ee0b75",
  "files": [
   {
    "path": "models/cs-en/retrain_hr_EwWhUov8TP6D_oolATvbUA/exported/model.csen.intgemm.alphas.bin.gz",
    "size": 22830296
   },
   {
    "path": "models/cs-en/retrain_hr_EwWhUov8TP6D_oolATvbUA/exported/lex.50.50.csen.s2t.bin.gz",
    "size": 2493702
   },
   {
    "path": "models/cs-en/retrain_hr_EwWhUov8TP6D_oolATvbUA/exported/vocab.csen.spm.gz",
    "size": 412691
   }
  ]
 },
 {
  "pair": "da-en",
  "from": "da",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8915,
  "modelSha256": "2c1ace24220c905404bbb1de14bfeda8a391ef8d6c56f3b193a9d3e340d99b12",
  "files": [
   {
    "path": "models/da-en/spring-2024_U1vVpsWWT-K4L9pRfP1K1g/exported/model.daen.intgemm.alphas.bin.gz",
    "size": 12525769
   },
   {
    "path": "models/da-en/spring-2024_U1vVpsWWT-K4L9pRfP1K1g/exported/lex.50.50.daen.s2t.bin.gz",
    "size": 2170970
   },
   {
    "path": "models/da-en/spring-2024_U1vVpsWWT-K4L9pRfP1K1g/exported/vocab.daen.spm.gz",
    "size": 399344
   }
  ]
 },
 {
  "pair": "de-en",
  "from": "de",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8813,
  "modelSha256": "3e6f7c2c2425d10824797270b382bee718ff34af2cab9308841c82ca46dc6f20",
  "files": [
   {
    "path": "models/de-en/retrain_hr2_WZOW24i4QJmIib61LeHfwg/exported/model.deen.intgemm.alphas.bin.gz",
    "size": 22403755
   },
   {
    "path": "models/de-en/retrain_hr2_WZOW24i4QJmIib61LeHfwg/exported/lex.50.50.deen.s2t.bin.gz",
    "size": 2626658
   },
   {
    "path": "models/de-en/retrain_hr2_WZOW24i4QJmIib61LeHfwg/exported/vocab.deen.spm.gz",
    "size": 413879
   }
  ]
 },
 {
  "pair": "el-en",
  "from": "el",
  "to": "en",
  "arch": "tiny",
  "comet": 0.855,
  "modelSha256": "0a43c3716156061494d995d0c88113e789f8d919e0c88a15bc1ad360e0482a8c",
  "files": [
   {
    "path": "models/el-en/spring-2024_RJucgx7LRMKB9E4oSSzdtA/exported/model.elen.intgemm.alphas.bin.gz",
    "size": 12696541
   },
   {
    "path": "models/el-en/spring-2024_RJucgx7LRMKB9E4oSSzdtA/exported/lex.50.50.elen.s2t.bin.gz",
    "size": 1851246
   },
   {
    "path": "models/el-en/spring-2024_RJucgx7LRMKB9E4oSSzdtA/exported/vocab.elen.spm.gz",
    "size": 419174
   }
  ]
 },
 {
  "pair": "en-af",
  "from": "en",
  "to": "af",
  "arch": "base-memory",
  "comet": 0.8654,
  "modelSha256": "afc1dcb25774e61f513fe722e037744a18c23063ba799bb01f5cdec5cc79b502",
  "files": [
   {
    "path": "models/en-af/next26_CqoXSiBvSUq9Co3ePAYA1w/exported/model.enaf.intgemm.alphas.bin.gz",
    "size": 23561122
   },
   {
    "path": "models/en-af/next26_CqoXSiBvSUq9Co3ePAYA1w/exported/lex.50.50.enaf.s2t.bin.gz",
    "size": 1667268
   },
   {
    "path": "models/en-af/next26_CqoXSiBvSUq9Co3ePAYA1w/exported/vocab.enaf.spm.gz",
    "size": 409344
   }
  ]
 },
 {
  "pair": "en-ar",
  "from": "en",
  "to": "ar",
  "arch": "base-memory",
  "comet": 0.8596,
  "modelSha256": "ae659d7045fc2e5d6ba50583586a5d94ee4358d92c019847e37b57a0e627faa8",
  "files": [
   {
    "path": "models/en-ar/retrain_base-memory_G3CmhwG_TZext3cys-udHg/exported/model.enar.intgemm.alphas.bin.gz",
    "size": 22857819
   },
   {
    "path": "models/en-ar/retrain_base-memory_G3CmhwG_TZext3cys-udHg/exported/lex.50.50.enar.s2t.bin.gz",
    "size": 1639219
   },
   {
    "path": "models/en-ar/retrain_base-memory_G3CmhwG_TZext3cys-udHg/exported/vocab.enar.spm.gz",
    "size": 418930
   }
  ]
 },
 {
  "pair": "en-az",
  "from": "en",
  "to": "az",
  "arch": "base-memory",
  "comet": 0.8507,
  "modelSha256": "fcf1f5f36dd586db7078e938252f17ecb90ae6f2d1b28952fc3878738f81336a",
  "files": [
   {
    "path": "models/en-az/next26_ZfHA551CQiOdY5lzUcGhVA/exported/model.enaz.intgemm.alphas.bin.gz",
    "size": 23035063
   },
   {
    "path": "models/en-az/next26_ZfHA551CQiOdY5lzUcGhVA/exported/lex.50.50.enaz.s2t.bin.gz",
    "size": 1673403
   },
   {
    "path": "models/en-az/next26_ZfHA551CQiOdY5lzUcGhVA/exported/vocab.enaz.spm.gz",
    "size": 420132
   }
  ]
 },
 {
  "pair": "en-be",
  "from": "en",
  "to": "be",
  "arch": "base-memory",
  "comet": 0.8321,
  "modelSha256": "88fb3a6e2cc4b936313596eef445a548e63e1ca3ef0dfa54b88229c3ce877116",
  "files": [
   {
    "path": "models/en-be/next26-beam4_EsLoydFIQ42maj5NJ8d6Qg/exported/model.enbe.intgemm.alphas.bin.gz",
    "size": 22851751
   },
   {
    "path": "models/en-be/next26-beam4_EsLoydFIQ42maj5NJ8d6Qg/exported/lex.50.50.enbe.s2t.bin.gz",
    "size": 1342392
   },
   {
    "path": "models/en-be/next26-beam4_EsLoydFIQ42maj5NJ8d6Qg/exported/vocab.enbe.spm.gz",
    "size": 437794
   }
  ]
 },
 {
  "pair": "en-bg",
  "from": "en",
  "to": "bg",
  "arch": "base-memory",
  "comet": 0.8985,
  "modelSha256": "e2b30db98ac6706efc893067a74e51f36f015a8f820fe8a4f0f5052fa6a22f30",
  "files": [
   {
    "path": "models/en-bg/retrain_hr_eAF9fkYRScmBmvvfdT4XWw/exported/model.enbg.intgemm.alphas.bin.gz",
    "size": 23432015
   },
   {
    "path": "models/en-bg/retrain_hr_eAF9fkYRScmBmvvfdT4XWw/exported/lex.50.50.enbg.s2t.bin.gz",
    "size": 1548577
   },
   {
    "path": "models/en-bg/retrain_hr_eAF9fkYRScmBmvvfdT4XWw/exported/vocab.enbg.spm.gz",
    "size": 434940
   }
  ]
 },
 {
  "pair": "en-bn",
  "from": "en",
  "to": "bn",
  "arch": "tiny",
  "comet": 0.8471,
  "modelSha256": "b63c8d5f8fdc1fcb8bbb2d20c751faab94af67ee1822427665119c93a11f6596",
  "files": [
   {
    "path": "models/en-bn/h1-2025_TYlSskC_Sk6lBlfWRetXmg/exported/model.enbn.intgemm.alphas.bin.gz",
    "size": 12821521
   },
   {
    "path": "models/en-bn/h1-2025_TYlSskC_Sk6lBlfWRetXmg/exported/lex.50.50.enbn.s2t.bin.gz",
    "size": 1607697
   },
   {
    "path": "models/en-bn/h1-2025_TYlSskC_Sk6lBlfWRetXmg/exported/vocab.enbn.spm.gz",
    "size": 437373
   }
  ]
 },
 {
  "pair": "en-bs",
  "from": "en",
  "to": "bs",
  "arch": "base-memory",
  "comet": 0.896,
  "modelSha256": "27575113fffad6c45a0bad36bd1823c4f319ed30f65ec134815b67bdae0d9f8d",
  "files": [
   {
    "path": "models/en-bs/hbs-topk10_HBBkp2ozSYaY9f7WVGRtpA/exported/model.enbs.intgemm.alphas.bin.gz",
    "size": 22932779
   },
   {
    "path": "models/en-bs/hbs-topk10_HBBkp2ozSYaY9f7WVGRtpA/exported/lex.50.50.enbs.s2t.bin.gz",
    "size": 1682912
   },
   {
    "path": "models/en-bs/hbs-topk10_HBBkp2ozSYaY9f7WVGRtpA/exported/vocab.enbs.spm.gz",
    "size": 412204
   }
  ]
 },
 {
  "pair": "en-ca",
  "from": "en",
  "to": "ca",
  "arch": "base-memory",
  "comet": 0.8696,
  "modelSha256": "735881c99ff303e55eb2e92a3b86762523d5dd1a4797b2574b851062051426ee",
  "files": [
   {
    "path": "models/en-ca/short-sentences_dqpjVFEaT2WLVB2nV0_H2g/exported/model.enca.intgemm.alphas.bin.gz",
    "size": 23174479
   },
   {
    "path": "models/en-ca/short-sentences_dqpjVFEaT2WLVB2nV0_H2g/exported/lex.50.50.enca.s2t.bin.gz",
    "size": 2085904
   },
   {
    "path": "models/en-ca/short-sentences_dqpjVFEaT2WLVB2nV0_H2g/exported/vocab.enca.spm.gz",
    "size": 409866
   }
  ]
 },
 {
  "pair": "en-cs",
  "from": "en",
  "to": "cs",
  "arch": "base-memory",
  "comet": 0.8908,
  "modelSha256": "1d7855f91c3e2b8ef79fbea62707d46ceb8a1ad01834ef6dd500f32a7006cc2c",
  "files": [
   {
    "path": "models/en-cs/retrain_hr_F_JF0vqvSjSwn3caQQcicA/exported/model.encs.intgemm.alphas.bin.gz",
    "size": 23192301
   },
   {
    "path": "models/en-cs/retrain_hr_F_JF0vqvSjSwn3caQQcicA/exported/lex.50.50.encs.s2t.bin.gz",
    "size": 1896925
   },
   {
    "path": "models/en-cs/retrain_hr_F_JF0vqvSjSwn3caQQcicA/exported/vocab.encs.spm.gz",
    "size": 412691
   }
  ]
 },
 {
  "pair": "en-da",
  "from": "en",
  "to": "da",
  "arch": "tiny",
  "comet": 0.8908,
  "modelSha256": "0157ed1162dd5a7a0fc6a3cc86014ec21cb47a8febf77164df24d8921270bb29",
  "files": [
   {
    "path": "models/en-da/spring-2024_XUm0Ij8WSfabkKeKA_Xv_g/exported/model.enda.intgemm.alphas.bin.gz",
    "size": 12723889
   },
   {
    "path": "models/en-da/spring-2024_XUm0Ij8WSfabkKeKA_Xv_g/exported/lex.50.50.enda.s2t.bin.gz",
    "size": 1582768
   },
   {
    "path": "models/en-da/spring-2024_XUm0Ij8WSfabkKeKA_Xv_g/exported/vocab.enda.spm.gz",
    "size": 398818
   }
  ]
 },
 {
  "pair": "en-de",
  "from": "en",
  "to": "de",
  "arch": "base-memory",
  "comet": 0.867,
  "modelSha256": "8df29d9494d19f47fd5d97c6a73474c6f657e9f81c1a607c431d02befdf3810f",
  "files": [
   {
    "path": "models/en-de/retrain_hr_fix_names_SCgGhxUPQ2WAECHLRtzrMg/exported/model.ende.intgemm.alphas.bin.gz",
    "size": 22992073
   },
   {
    "path": "models/en-de/retrain_hr_fix_names_SCgGhxUPQ2WAECHLRtzrMg/exported/lex.50.50.ende.s2t.bin.gz",
    "size": 2314750
   },
   {
    "path": "models/en-de/retrain_hr_fix_names_SCgGhxUPQ2WAECHLRtzrMg/exported/vocab.ende.spm.gz",
    "size": 413879
   }
  ]
 },
 {
  "pair": "en-el",
  "from": "en",
  "to": "el",
  "arch": "tiny",
  "comet": 0.8721,
  "modelSha256": "724b358d399c6b23444de36d76e9e2630c7024c29d9e617323b820a11631535a",
  "files": [
   {
    "path": "models/en-el/spring-2024_Y3ThG3XkTxG4ROUQK2LpVg/exported/model.enel.intgemm.alphas.bin.gz",
    "size": 12808027
   },
   {
    "path": "models/en-el/spring-2024_Y3ThG3XkTxG4ROUQK2LpVg/exported/lex.50.50.enel.s2t.bin.gz",
    "size": 1352643
   },
   {
    "path": "models/en-el/spring-2024_Y3ThG3XkTxG4ROUQK2LpVg/exported/vocab.enel.spm.gz",
    "size": 419275
   }
  ]
 },
 {
  "pair": "en-es",
  "from": "en",
  "to": "es",
  "arch": "base-memory",
  "comet": 0.854,
  "modelSha256": "3b1c399511c01c84c36fae5c0524df44096288efdc8236e182b5c97d7ad2244c",
  "files": [
   {
    "path": "models/en-es/retrain_hr_fix_names_CUAEXUHoQum_cFqh-ZAryw/exported/model.enes.intgemm.alphas.bin.gz",
    "size": 22698792
   },
   {
    "path": "models/en-es/retrain_hr_fix_names_CUAEXUHoQum_cFqh-ZAryw/exported/lex.50.50.enes.s2t.bin.gz",
    "size": 2265250
   },
   {
    "path": "models/en-es/retrain_hr_fix_names_CUAEXUHoQum_cFqh-ZAryw/exported/vocab.enes.spm.gz",
    "size": 409312
   }
  ]
 },
 {
  "pair": "en-et",
  "from": "en",
  "to": "et",
  "arch": "base-memory",
  "comet": 0.904,
  "modelSha256": "36bdc87f8d500861a5d286ebd3ea58df530da87e31b8a233f5e9c46c300c281d",
  "files": [
   {
    "path": "models/en-et/retrain_hr_GubU3EaMRY2VkR8p1dPUNw/exported/model.enet.intgemm.alphas.bin.gz",
    "size": 22951751
   },
   {
    "path": "models/en-et/retrain_hr_GubU3EaMRY2VkR8p1dPUNw/exported/lex.50.50.enet.s2t.bin.gz",
    "size": 1865410
   },
   {
    "path": "models/en-et/retrain_hr_GubU3EaMRY2VkR8p1dPUNw/exported/vocab.enet.spm.gz",
    "size": 414262
   }
  ]
 },
 {
  "pair": "en-eu",
  "from": "en",
  "to": "eu",
  "arch": "base-memory",
  "comet": 0.8634,
  "modelSha256": "f28d03817b718806c9262e3d76960efb8cbd04d0721307c8e23edcae9364150a",
  "files": [
   {
    "path": "models/en-eu/eneu-baseline_IXuA7hOrQPCVZJOp6LIYVw/exported/model.eneu.intgemm.alphas.bin.gz",
    "size": 23068167
   },
   {
    "path": "models/en-eu/eneu-baseline_IXuA7hOrQPCVZJOp6LIYVw/exported/lex.50.50.eneu.s2t.bin.gz",
    "size": 1638880
   },
   {
    "path": "models/en-eu/eneu-baseline_IXuA7hOrQPCVZJOp6LIYVw/exported/vocab.eneu.spm.gz",
    "size": 409774
   }
  ]
 },
 {
  "pair": "en-fa",
  "from": "en",
  "to": "fa",
  "arch": "tiny",
  "comet": 0.8462,
  "modelSha256": "456ad3952bcc59d208c76baba4dcef340ee4239416bd760d6fec27f9a16228f8",
  "files": [
   {
    "path": "models/en-fa/h1-2025_c_TYU1BOTByxOnnkAunO7g/exported/model.enfa.intgemm.alphas.bin.gz",
    "size": 13058508
   },
   {
    "path": "models/en-fa/h1-2025_c_TYU1BOTByxOnnkAunO7g/exported/lex.50.50.enfa.s2t.bin.gz",
    "size": 1728367
   },
   {
    "path": "models/en-fa/h1-2025_c_TYU1BOTByxOnnkAunO7g/exported/vocab.enfa.spm.gz",
    "size": 416223
   }
  ]
 },
 {
  "pair": "en-fi",
  "from": "en",
  "to": "fi",
  "arch": "base-memory",
  "comet": 0.9079,
  "modelSha256": "88b0caa4cc6980d632801cb2b1950748f1dc43ad2ac83678917ad86c720b5cdd",
  "files": [
   {
    "path": "models/en-fi/retrain_hr_b45LsGaNQFyDRhHAvBbKrA/exported/model.enfi.intgemm.alphas.bin.gz",
    "size": 22580027
   },
   {
    "path": "models/en-fi/retrain_hr_b45LsGaNQFyDRhHAvBbKrA/exported/lex.50.50.enfi.s2t.bin.gz",
    "size": 1875557
   },
   {
    "path": "models/en-fi/retrain_hr_b45LsGaNQFyDRhHAvBbKrA/exported/vocab.enfi.spm.gz",
    "size": 414280
   }
  ]
 },
 {
  "pair": "en-fr",
  "from": "en",
  "to": "fr",
  "arch": "base-memory",
  "comet": 0.8653,
  "modelSha256": "6322e296d4fecfe395a8d5723da4ec37ecbe6d7613bb1dfcf4b28e2a47498b68",
  "files": [
   {
    "path": "models/en-fr/retrain_hr_NLIxDbE1TBGyOTI-zwZagw/exported/model.enfr.intgemm.alphas.bin.gz",
    "size": 23045432
   },
   {
    "path": "models/en-fr/retrain_hr_NLIxDbE1TBGyOTI-zwZagw/exported/lex.50.50.enfr.s2t.bin.gz",
    "size": 2297334
   },
   {
    "path": "models/en-fr/retrain_hr_NLIxDbE1TBGyOTI-zwZagw/exported/vocab.enfr.spm.gz",
    "size": 409706
   }
  ]
 },
 {
  "pair": "en-gl",
  "from": "en",
  "to": "gl",
  "arch": "base-memory",
  "comet": 0.8616,
  "modelSha256": "bec08e5408932c3813ccfb565ab7003d334dd6ca148c9d2bd074e17b8c0be1b1",
  "files": [
   {
    "path": "models/en-gl/engl-finetranslations_d_vpGU94Qz-VGUAvC-QW1w/exported/model.engl.intgemm.alphas.bin.gz",
    "size": 23427851
   },
   {
    "path": "models/en-gl/engl-finetranslations_d_vpGU94Qz-VGUAvC-QW1w/exported/lex.50.50.engl.s2t.bin.gz",
    "size": 1598079
   },
   {
    "path": "models/en-gl/engl-finetranslations_d_vpGU94Qz-VGUAvC-QW1w/exported/vocab.engl.spm.gz",
    "size": 410563
   }
  ]
 },
 {
  "pair": "en-gu",
  "from": "en",
  "to": "gu",
  "arch": "tiny",
  "comet": 0.8606,
  "modelSha256": "0f2c8bc7f13ecb9b89459e8fd9af6d8736e0f6b1c8f8a80f747fcdc030d0a588",
  "files": [
   {
    "path": "models/en-gu/h1-2025_Na2-WpCIR1Sdy17l-XDeLA/exported/model.engu.intgemm.alphas.bin.gz",
    "size": 12657911
   },
   {
    "path": "models/en-gu/h1-2025_Na2-WpCIR1Sdy17l-XDeLA/exported/lex.50.50.engu.s2t.bin.gz",
    "size": 1529098
   },
   {
    "path": "models/en-gu/h1-2025_Na2-WpCIR1Sdy17l-XDeLA/exported/vocab.engu.spm.gz",
    "size": 434881
   }
  ]
 },
 {
  "pair": "en-he",
  "from": "en",
  "to": "he",
  "arch": "tiny",
  "comet": 0.8681,
  "modelSha256": "e37ac6e6f131704c85deb94a657aa20afbb44db2879f44aec9c33a34f4467587",
  "files": [
   {
    "path": "models/en-he/h1-2025_QtanzRiDRISacRVw4WzWYQ/exported/model.enhe.intgemm.alphas.bin.gz",
    "size": 12979964
   },
   {
    "path": "models/en-he/h1-2025_QtanzRiDRISacRVw4WzWYQ/exported/lex.50.50.enhe.s2t.bin.gz",
    "size": 1567190
   },
   {
    "path": "models/en-he/h1-2025_QtanzRiDRISacRVw4WzWYQ/exported/vocab.enhe.spm.gz",
    "size": 411686
   }
  ]
 },
 {
  "pair": "en-hi",
  "from": "en",
  "to": "hi",
  "arch": "tiny",
  "comet": 0.7902,
  "modelSha256": "18682fa6aa1c1b2f78a6fcbcb354755094d623e65436ef7821720c5213e11a49",
  "files": [
   {
    "path": "models/en-hi/h1-2025_KoJuCNf_Q42R2Bz6j2jlOQ/exported/model.enhi.intgemm.alphas.bin.gz",
    "size": 12736263
   },
   {
    "path": "models/en-hi/h1-2025_KoJuCNf_Q42R2Bz6j2jlOQ/exported/lex.50.50.enhi.s2t.bin.gz",
    "size": 1690062
   },
   {
    "path": "models/en-hi/h1-2025_KoJuCNf_Q42R2Bz6j2jlOQ/exported/vocab.enhi.spm.gz",
    "size": 430026
   }
  ]
 },
 {
  "pair": "en-hr",
  "from": "en",
  "to": "hr",
  "arch": "base-memory",
  "comet": 0.8957,
  "modelSha256": "2f34590dff70aec009d3c6e9bee7a4a18aa6a0a1978c7dc49c686eb454b77704",
  "files": [
   {
    "path": "models/en-hr/hbs-topk10_PLHJ-5OxSNyWlwZM12Kghw/exported/model.enhr.intgemm.alphas.bin.gz",
    "size": 22758240
   },
   {
    "path": "models/en-hr/hbs-topk10_PLHJ-5OxSNyWlwZM12Kghw/exported/lex.50.50.enhr.s2t.bin.gz",
    "size": 1713561
   },
   {
    "path": "models/en-hr/hbs-topk10_PLHJ-5OxSNyWlwZM12Kghw/exported/vocab.enhr.spm.gz",
    "size": 410897
   }
  ]
 },
 {
  "pair": "en-hu",
  "from": "en",
  "to": "hu",
  "arch": "base-memory",
  "comet": 0.8857,
  "modelSha256": "0c42f56edca74b3f732a74c64553c47d0005b50cf095f43024601985fab5d461",
  "files": [
   {
    "path": "models/en-hu/next26_Tzv045N-SASkA8X287pEqg/exported/model.enhu.intgemm.alphas.bin.gz",
    "size": 22889950
   },
   {
    "path": "models/en-hu/next26_Tzv045N-SASkA8X287pEqg/exported/lex.50.50.enhu.s2t.bin.gz",
    "size": 1794658
   },
   {
    "path": "models/en-hu/next26_Tzv045N-SASkA8X287pEqg/exported/vocab.enhu.spm.gz",
    "size": 421527
   }
  ]
 },
 {
  "pair": "en-id",
  "from": "en",
  "to": "id",
  "arch": "tiny",
  "comet": 0.9053,
  "modelSha256": "f81f13eef703a4e0650ffc3138a0f4bab7b6c8bfd173ef1b7bda68d16b8bc7e8",
  "files": [
   {
    "path": "models/en-id/spring-2024_bbjDBFoDTNGSUo2if3ET_A/exported/model.enid.intgemm.alphas.bin.gz",
    "size": 12503257
   },
   {
    "path": "models/en-id/spring-2024_bbjDBFoDTNGSUo2if3ET_A/exported/lex.50.50.enid.s2t.bin.gz",
    "size": 1734565
   },
   {
    "path": "models/en-id/spring-2024_bbjDBFoDTNGSUo2if3ET_A/exported/vocab.enid.spm.gz",
    "size": 379806
   }
  ]
 },
 {
  "pair": "en-is",
  "from": "en",
  "to": "is",
  "arch": "base-memory",
  "comet": 0.8374,
  "modelSha256": "459626236a49158aa555facd23e5f594e2f8416f4ebad32e0548af94c5b1ae0c",
  "files": [
   {
    "path": "models/en-is/docmt-vocab_EkZBaZqDS5Cce_lC2BpxlA/exported/model.enis.intgemm.alphas.bin.gz",
    "size": 22588003
   },
   {
    "path": "models/en-is/docmt-vocab_EkZBaZqDS5Cce_lC2BpxlA/exported/lex.50.50.enis.s2t.bin.gz",
    "size": 1977789
   },
   {
    "path": "models/en-is/docmt-vocab_EkZBaZqDS5Cce_lC2BpxlA/exported/vocab.enis.spm.gz",
    "size": 413543
   }
  ]
 },
 {
  "pair": "en-it",
  "from": "en",
  "to": "it",
  "arch": "base-memory",
  "comet": 0.8655,
  "modelSha256": "248f47568788ecc351da7e5e07064d4153b4f71e011364ae2c931ffeec4d1cc2",
  "files": [
   {
    "path": "models/en-it/retrain_hr_fix_names_GPSr_u8PSmC9fOx1ZDCHoA/exported/model.enit.intgemm.alphas.bin.gz",
    "size": 23892889
   },
   {
    "path": "models/en-it/retrain_hr_fix_names_GPSr_u8PSmC9fOx1ZDCHoA/exported/lex.50.50.enit.s2t.bin.gz",
    "size": 2209348
   },
   {
    "path": "models/en-it/retrain_hr_fix_names_GPSr_u8PSmC9fOx1ZDCHoA/exported/vocab.enit.spm.gz",
    "size": 407598
   }
  ]
 },
 {
  "pair": "en-ja",
  "from": "en",
  "to": "ja",
  "arch": "base-memory",
  "comet": 0.9003,
  "modelSha256": "59ae659f9bb63e4f81f474fe3c03d3f4499434b5f9e779fab7c12a45f31fd562",
  "files": [
   {
    "path": "models/en-ja/llmaat_finetune10M_qe8_f2_ApiGGQIwTKuF9i_k3n9Q2Q/exported/model.enja.intgemm.alphas.bin.gz",
    "size": 33052218
   },
   {
    "path": "models/en-ja/llmaat_finetune10M_qe8_f2_ApiGGQIwTKuF9i_k3n9Q2Q/exported/lex.50.50.enja.s2t.bin.gz",
    "size": 2341409
   },
   {
    "path": "models/en-ja/llmaat_finetune10M_qe8_f2_ApiGGQIwTKuF9i_k3n9Q2Q/exported/srcvocab.enja.spm.gz",
    "size": 404352
   },
   {
    "path": "models/en-ja/llmaat_finetune10M_qe8_f2_ApiGGQIwTKuF9i_k3n9Q2Q/exported/trgvocab.enja.spm.gz",
    "size": 431278
   }
  ]
 },
 {
  "pair": "en-kn",
  "from": "en",
  "to": "kn",
  "arch": "tiny",
  "comet": 0.8433,
  "modelSha256": "17a5ddc86e24f62c04aa15272930275812b5c1674bec50a877528680d5834d2d",
  "files": [
   {
    "path": "models/en-kn/h1-2025_DDVsjRwsQ8GL3-JAiAmmfQ/exported/model.enkn.intgemm.alphas.bin.gz",
    "size": 13009213
   },
   {
    "path": "models/en-kn/h1-2025_DDVsjRwsQ8GL3-JAiAmmfQ/exported/lex.50.50.enkn.s2t.bin.gz",
    "size": 1416160
   },
   {
    "path": "models/en-kn/h1-2025_DDVsjRwsQ8GL3-JAiAmmfQ/exported/vocab.enkn.spm.gz",
    "size": 450046
   }
  ]
 },
 {
  "pair": "en-ko",
  "from": "en",
  "to": "ko",
  "arch": "base-memory",
  "comet": 0.8708,
  "modelSha256": "ffe5ef2ce3f2e944055e35310bab186f6a70d533a0ee4394adf716a0e383afbb",
  "files": [
   {
    "path": "models/en-ko/cjk_retrain_base-memory_GP50C3MpQ9apCWZOW-f3PA/exported/model.enko.intgemm.alphas.bin.gz",
    "size": 33738001
   },
   {
    "path": "models/en-ko/cjk_retrain_base-memory_GP50C3MpQ9apCWZOW-f3PA/exported/lex.50.50.enko.s2t.bin.gz",
    "size": 3471311
   },
   {
    "path": "models/en-ko/cjk_retrain_base-memory_GP50C3MpQ9apCWZOW-f3PA/exported/srcvocab.enko.spm.gz",
    "size": 402480
   },
   {
    "path": "models/en-ko/cjk_retrain_base-memory_GP50C3MpQ9apCWZOW-f3PA/exported/trgvocab.enko.spm.gz",
    "size": 412614
   }
  ]
 },
 {
  "pair": "en-lt",
  "from": "en",
  "to": "lt",
  "arch": "base-memory",
  "comet": 0.883,
  "modelSha256": "d27c676d9d761c2abfffec83956e32b2923f3f745b56acdbd84c49d888cdc94e",
  "files": [
   {
    "path": "models/en-lt/h1-2025_CpawQ31iTrmnax9Xi0DkBw/exported/model.enlt.intgemm.alphas.bin.gz",
    "size": 22865642
   },
   {
    "path": "models/en-lt/h1-2025_CpawQ31iTrmnax9Xi0DkBw/exported/lex.50.50.enlt.s2t.bin.gz",
    "size": 1769752
   },
   {
    "path": "models/en-lt/h1-2025_CpawQ31iTrmnax9Xi0DkBw/exported/vocab.enlt.spm.gz",
    "size": 403356
   }
  ]
 },
 {
  "pair": "en-lv",
  "from": "en",
  "to": "lv",
  "arch": "base-memory",
  "comet": 0.8686,
  "modelSha256": "715f9f444dffa0b39e71955c28bffd30afa4cc8300a192ec8fabb766cc5ba11d",
  "files": [
   {
    "path": "models/en-lv/h1-2025_L9sajlF2TCKfEzDro4tK3Q/exported/model.enlv.intgemm.alphas.bin.gz",
    "size": 23727668
   },
   {
    "path": "models/en-lv/h1-2025_L9sajlF2TCKfEzDro4tK3Q/exported/lex.50.50.enlv.s2t.bin.gz",
    "size": 1725879
   },
   {
    "path": "models/en-lv/h1-2025_L9sajlF2TCKfEzDro4tK3Q/exported/vocab.enlv.spm.gz",
    "size": 407540
   }
  ]
 },
 {
  "pair": "en-ml",
  "from": "en",
  "to": "ml",
  "arch": "tiny",
  "comet": 0.8676,
  "modelSha256": "c461749c8315f6417104cf4df32e5063e86cb101203f9629512294c1c8ab5337",
  "files": [
   {
    "path": "models/en-ml/h1-2025_UylcthuMRoelqd6lsCbXJw/exported/model.enml.intgemm.alphas.bin.gz",
    "size": 12570038
   },
   {
    "path": "models/en-ml/h1-2025_UylcthuMRoelqd6lsCbXJw/exported/lex.50.50.enml.s2t.bin.gz",
    "size": 1275347
   },
   {
    "path": "models/en-ml/h1-2025_UylcthuMRoelqd6lsCbXJw/exported/vocab.enml.spm.gz",
    "size": 454768
   }
  ]
 },
 {
  "pair": "en-mr",
  "from": "en",
  "to": "mr",
  "arch": "base-memory",
  "comet": 0.7599,
  "modelSha256": "1520f77c2f1c703b6148e4452b376ac28aec1e63c467eedec8a986864827ce8c",
  "files": [
   {
    "path": "models/en-mr/indictrans2-teacher_YxWwPatgTHy0imIiIafh5A/exported/model.enmr.intgemm.alphas.bin.gz",
    "size": 22896929
   },
   {
    "path": "models/en-mr/indictrans2-teacher_YxWwPatgTHy0imIiIafh5A/exported/lex.50.50.enmr.s2t.bin.gz",
    "size": 1401383
   },
   {
    "path": "models/en-mr/indictrans2-teacher_YxWwPatgTHy0imIiIafh5A/exported/vocab.enmr.spm.gz",
    "size": 443275
   }
  ]
 },
 {
  "pair": "en-ms",
  "from": "en",
  "to": "ms",
  "arch": "tiny",
  "comet": 0.8813,
  "modelSha256": "3d6961462ffa711413d513624d7e6399b3560c2b0994daa73b0a45699e657af8",
  "files": [
   {
    "path": "models/en-ms/h1-2025_Ba76abX1Qtums6Vbv95tzg/exported/model.enms.intgemm.alphas.bin.gz",
    "size": 13039668
   },
   {
    "path": "models/en-ms/h1-2025_Ba76abX1Qtums6Vbv95tzg/exported/lex.50.50.enms.s2t.bin.gz",
    "size": 2044118
   },
   {
    "path": "models/en-ms/h1-2025_Ba76abX1Qtums6Vbv95tzg/exported/vocab.enms.spm.gz",
    "size": 404033
   }
  ]
 },
 {
  "pair": "en-nb",
  "from": "en",
  "to": "nb",
  "arch": "tiny",
  "comet": 0.901,
  "modelSha256": "78429eb7f544361061c9d9ec2f0872adf30b76e4c9ef3dbaab1210a0f2aa19b5",
  "files": [
   {
    "path": "models/en-nb/h1-2025_A0d8NsivR6Szy2dI4Nz6FQ/exported/model.ennb.intgemm.alphas.bin.gz",
    "size": 12713727
   },
   {
    "path": "models/en-nb/h1-2025_A0d8NsivR6Szy2dI4Nz6FQ/exported/lex.50.50.ennb.s2t.bin.gz",
    "size": 2193397
   },
   {
    "path": "models/en-nb/h1-2025_A0d8NsivR6Szy2dI4Nz6FQ/exported/vocab.ennb.spm.gz",
    "size": 409037
   }
  ]
 },
 {
  "pair": "en-nl",
  "from": "en",
  "to": "nl",
  "arch": "base-memory",
  "comet": 0.865,
  "modelSha256": "7e8402da61972dc2fdcf7147c7f1e12f7916a6d9349514ee7a731288357575a9",
  "files": [
   {
    "path": "models/en-nl/retrain_hr_fix_names_fR8XhBiBQniIbi4I_ebJ2Q/exported/model.ennl.intgemm.alphas.bin.gz",
    "size": 23386633
   },
   {
    "path": "models/en-nl/retrain_hr_fix_names_fR8XhBiBQniIbi4I_ebJ2Q/exported/lex.50.50.ennl.s2t.bin.gz",
    "size": 2155034
   },
   {
    "path": "models/en-nl/retrain_hr_fix_names_fR8XhBiBQniIbi4I_ebJ2Q/exported/vocab.ennl.spm.gz",
    "size": 410222
   }
  ]
 },
 {
  "pair": "en-no",
  "from": "en",
  "to": "no",
  "arch": "tiny",
  "comet": 0.901,
  "modelSha256": "78429eb7f544361061c9d9ec2f0872adf30b76e4c9ef3dbaab1210a0f2aa19b5",
  "files": [
   {
    "path": "models/en-no/h1-2025_A0d8NsivR6Szy2dI4Nz6FQ/exported/model.enno.intgemm.alphas.bin.gz",
    "size": 12713727
   },
   {
    "path": "models/en-no/h1-2025_A0d8NsivR6Szy2dI4Nz6FQ/exported/lex.50.50.enno.s2t.bin.gz",
    "size": 2193397
   },
   {
    "path": "models/en-no/h1-2025_A0d8NsivR6Szy2dI4Nz6FQ/exported/vocab.enno.spm.gz",
    "size": 409037
   }
  ]
 },
 {
  "pair": "en-pl",
  "from": "en",
  "to": "pl",
  "arch": "base-memory",
  "comet": 0.8683,
  "modelSha256": "b0b59716bcc8f46b8dc6ab5c32a2732acaad42a5a6d9ae9b472526a1bb0d71d4",
  "files": [
   {
    "path": "models/en-pl/retrain_hr_fix_names_YmTlfuUsSKCbUp75UXaUuw/exported/model.enpl.intgemm.alphas.bin.gz",
    "size": 22577447
   },
   {
    "path": "models/en-pl/retrain_hr_fix_names_YmTlfuUsSKCbUp75UXaUuw/exported/lex.50.50.enpl.s2t.bin.gz",
    "size": 1874327
   },
   {
    "path": "models/en-pl/retrain_hr_fix_names_YmTlfuUsSKCbUp75UXaUuw/exported/vocab.enpl.spm.gz",
    "size": 413194
   }
  ]
 },
 {
  "pair": "en-pt",
  "from": "en",
  "to": "pt",
  "arch": "base-memory",
  "comet": 0.8889,
  "modelSha256": "07892fd2544ee79dcb643615d8f2debb9793fae16842e87c328e27a3dd26a770",
  "files": [
   {
    "path": "models/en-pt/retrain_hr_fix_names_Vnb0RUXTTd67hR-oLHM3eg/exported/model.enpt.intgemm.alphas.bin.gz",
    "size": 23340019
   },
   {
    "path": "models/en-pt/retrain_hr_fix_names_Vnb0RUXTTd67hR-oLHM3eg/exported/lex.50.50.enpt.s2t.bin.gz",
    "size": 2117608
   },
   {
    "path": "models/en-pt/retrain_hr_fix_names_Vnb0RUXTTd67hR-oLHM3eg/exported/vocab.enpt.spm.gz",
    "size": 408686
   }
  ]
 },
 {
  "pair": "en-ro",
  "from": "en",
  "to": "ro",
  "arch": "tiny",
  "comet": 0.8846,
  "modelSha256": "aa98c415e5beb1c5ee2f7d2508a3bbba949be223d7d9e5e1788ad0ae8598dda5",
  "files": [
   {
    "path": "models/en-ro/spring-2024_Ov3G4D_DRJa-4qTlILkPhg/exported/model.enro.intgemm.alphas.bin.gz",
    "size": 12207487
   },
   {
    "path": "models/en-ro/spring-2024_Ov3G4D_DRJa-4qTlILkPhg/exported/lex.50.50.enro.s2t.bin.gz",
    "size": 1846074
   },
   {
    "path": "models/en-ro/spring-2024_Ov3G4D_DRJa-4qTlILkPhg/exported/vocab.enro.spm.gz",
    "size": 397137
   }
  ]
 },
 {
  "pair": "en-ru",
  "from": "en",
  "to": "ru",
  "arch": "base-memory",
  "comet": 0.8745,
  "modelSha256": "184cb5cda528eeefc0f75f5d0035d787b71d74af135e3c5608d01ae02ecfb920",
  "files": [
   {
    "path": "models/en-ru/retrain_base-memory_KJ23-iDVTcymG1ZldWY17w/exported/model.enru.intgemm.alphas.bin.gz",
    "size": 21988864
   },
   {
    "path": "models/en-ru/retrain_base-memory_KJ23-iDVTcymG1ZldWY17w/exported/lex.50.50.enru.s2t.bin.gz",
    "size": 1378563
   },
   {
    "path": "models/en-ru/retrain_base-memory_KJ23-iDVTcymG1ZldWY17w/exported/vocab.enru.spm.gz",
    "size": 419005
   }
  ]
 },
 {
  "pair": "en-sk",
  "from": "en",
  "to": "sk",
  "arch": "base-memory",
  "comet": 0.8864,
  "modelSha256": "e33af359fd58c8958104b1b74b3ea302800ccba2f125c1629e09d7f9dd9a3804",
  "files": [
   {
    "path": "models/en-sk/h1-2025_NbGVkenLTPiss8w800509A/exported/model.ensk.intgemm.alphas.bin.gz",
    "size": 22902983
   },
   {
    "path": "models/en-sk/h1-2025_NbGVkenLTPiss8w800509A/exported/lex.50.50.ensk.s2t.bin.gz",
    "size": 1708788
   },
   {
    "path": "models/en-sk/h1-2025_NbGVkenLTPiss8w800509A/exported/vocab.ensk.spm.gz",
    "size": 405652
   }
  ]
 },
 {
  "pair": "en-sl",
  "from": "en",
  "to": "sl",
  "arch": "base-memory",
  "comet": 0.8789,
  "modelSha256": "a34fc5cc2f52733f64e37f8512cf1ddc4723c08a7a1a59d01fc2b6e641fc2280",
  "files": [
   {
    "path": "models/en-sl/h1-2025_Ph0DK4RhRMe7z4cLk-f7eg/exported/model.ensl.intgemm.alphas.bin.gz",
    "size": 22669559
   },
   {
    "path": "models/en-sl/h1-2025_Ph0DK4RhRMe7z4cLk-f7eg/exported/lex.50.50.ensl.s2t.bin.gz",
    "size": 1741316
   },
   {
    "path": "models/en-sl/h1-2025_Ph0DK4RhRMe7z4cLk-f7eg/exported/vocab.ensl.spm.gz",
    "size": 398763
   }
  ]
 },
 {
  "pair": "en-sq",
  "from": "en",
  "to": "sq",
  "arch": "tiny",
  "comet": 0.867,
  "modelSha256": "8a90d17ab2798509e639e544caa1d577f7cf87c31b9ab7e53890c8d1d59b6eee",
  "files": [
   {
    "path": "models/en-sq/h1-2025_HIreYm8_RDymI1qFdn0V5Q/exported/model.ensq.intgemm.alphas.bin.gz",
    "size": 13366206
   },
   {
    "path": "models/en-sq/h1-2025_HIreYm8_RDymI1qFdn0V5Q/exported/lex.50.50.ensq.s2t.bin.gz",
    "size": 1599959
   },
   {
    "path": "models/en-sq/h1-2025_HIreYm8_RDymI1qFdn0V5Q/exported/vocab.ensq.spm.gz",
    "size": 410650
   }
  ]
 },
 {
  "pair": "en-sr",
  "from": "en",
  "to": "sr",
  "arch": "base-memory",
  "comet": 0.885,
  "modelSha256": "d26e1c5a01f917c38ccda17d1bf116024ac4d988105e1bbf70bc5e8f9191c57a",
  "files": [
   {
    "path": "models/en-sr/hbs-topk10_KZK68xhrQWWeK6xcMRtd9A/exported/model.ensr.intgemm.alphas.bin.gz",
    "size": 23014587
   },
   {
    "path": "models/en-sr/hbs-topk10_KZK68xhrQWWeK6xcMRtd9A/exported/lex.50.50.ensr.s2t.bin.gz",
    "size": 1289317
   },
   {
    "path": "models/en-sr/hbs-topk10_KZK68xhrQWWeK6xcMRtd9A/exported/vocab.ensr.spm.gz",
    "size": 433623
   }
  ]
 },
 {
  "pair": "en-sv",
  "from": "en",
  "to": "sv",
  "arch": "tiny",
  "comet": 0.8918,
  "modelSha256": "65ea0db8e658435846f297384face62dbf1804cfc92de8388b0e368e6ecc25a7",
  "files": [
   {
    "path": "models/en-sv/spring-2024_bQQme71PS4eZRDl3NM-kgA/exported/model.ensv.intgemm.alphas.bin.gz",
    "size": 12775086
   },
   {
    "path": "models/en-sv/spring-2024_bQQme71PS4eZRDl3NM-kgA/exported/lex.50.50.ensv.s2t.bin.gz",
    "size": 1921270
   },
   {
    "path": "models/en-sv/spring-2024_bQQme71PS4eZRDl3NM-kgA/exported/vocab.ensv.spm.gz",
    "size": 398384
   }
  ]
 },
 {
  "pair": "en-ta",
  "from": "en",
  "to": "ta",
  "arch": "base-memory",
  "comet": 0.8855,
  "modelSha256": "83266ea604611756d1c3c358d7bed1fdf79a646c1f701b42c1db501c237c0f3b",
  "files": [
   {
    "path": "models/en-ta/next26-nobcbpcc_RgO3iURPQH2EjhUm533NWA/exported/model.enta.intgemm.alphas.bin.gz",
    "size": 23206004
   },
   {
    "path": "models/en-ta/next26-nobcbpcc_RgO3iURPQH2EjhUm533NWA/exported/lex.50.50.enta.s2t.bin.gz",
    "size": 1434399
   },
   {
    "path": "models/en-ta/next26-nobcbpcc_RgO3iURPQH2EjhUm533NWA/exported/vocab.enta.spm.gz",
    "size": 449763
   }
  ]
 },
 {
  "pair": "en-te",
  "from": "en",
  "to": "te",
  "arch": "tiny",
  "comet": 0.8507,
  "modelSha256": "a3fee2fcd39df975da28666c536adff60147dce59062fca6097bb42fb2a52500",
  "files": [
   {
    "path": "models/en-te/h1-2025_J_7yoPHaRJqsevUR512RsQ/exported/model.ente.intgemm.alphas.bin.gz",
    "size": 12590862
   },
   {
    "path": "models/en-te/h1-2025_J_7yoPHaRJqsevUR512RsQ/exported/lex.50.50.ente.s2t.bin.gz",
    "size": 1434105
   },
   {
    "path": "models/en-te/h1-2025_J_7yoPHaRJqsevUR512RsQ/exported/vocab.ente.spm.gz",
    "size": 448838
   }
  ]
 },
 {
  "pair": "en-th",
  "from": "en",
  "to": "th",
  "arch": "base-memory",
  "comet": 0.8593,
  "modelSha256": "80e326097655fca75f841130da3338a849aa245374e1616448bcf37b9523a05a",
  "files": [
   {
    "path": "models/en-th/new-opuscleaner-en-th-onestage-topk10_WIvJuHhrSyiXLtJBJOUrsA/exported/model.enth.intgemm.alphas.bin.gz",
    "size": 22976729
   },
   {
    "path": "models/en-th/new-opuscleaner-en-th-onestage-topk10_WIvJuHhrSyiXLtJBJOUrsA/exported/lex.50.50.enth.s2t.bin.gz",
    "size": 1601933
   },
   {
    "path": "models/en-th/new-opuscleaner-en-th-onestage-topk10_WIvJuHhrSyiXLtJBJOUrsA/exported/vocab.enth.spm.gz",
    "size": 450379
   }
  ]
 },
 {
  "pair": "en-tl",
  "from": "en",
  "to": "tl",
  "arch": "base-memory",
  "comet": 0.8339,
  "modelSha256": "33b71965ab9c9c533c63444551c9483e811dd540e75e4cfe21d062a83a60b72f",
  "files": [
   {
    "path": "models/en-tl/next26-nllb-bc09_DGa0cH2-QKOhfrPkVbnJFQ/exported/model.entl.intgemm.alphas.bin.gz",
    "size": 23500661
   },
   {
    "path": "models/en-tl/next26-nllb-bc09_DGa0cH2-QKOhfrPkVbnJFQ/exported/lex.50.50.entl.s2t.bin.gz",
    "size": 1412886
   },
   {
    "path": "models/en-tl/next26-nllb-bc09_DGa0cH2-QKOhfrPkVbnJFQ/exported/vocab.entl.spm.gz",
    "size": 408817
   }
  ]
 },
 {
  "pair": "en-tr",
  "from": "en",
  "to": "tr",
  "arch": "tiny",
  "comet": 0.875,
  "modelSha256": "ea3cd4ee09de190df265c78d84260e277a9a8a3ddff05eb55d72afe7fc0fdbf4",
  "files": [
   {
    "path": "models/en-tr/spring-2024_LiFGeNrEQpKdNlziG2qP_A/exported/model.entr.intgemm.alphas.bin.gz",
    "size": 13159314
   },
   {
    "path": "models/en-tr/spring-2024_LiFGeNrEQpKdNlziG2qP_A/exported/lex.50.50.entr.s2t.bin.gz",
    "size": 1546258
   },
   {
    "path": "models/en-tr/spring-2024_LiFGeNrEQpKdNlziG2qP_A/exported/vocab.entr.spm.gz",
    "size": 395473
   }
  ]
 },
 {
  "pair": "en-ug",
  "from": "en",
  "to": "ug",
  "arch": "base-memory",
  "comet": 0.8387,
  "modelSha256": "0fe41f8efab57c8f763d82af523f0219f5e4b90d559abccb4bf0c51d6af16660",
  "files": [
   {
    "path": "models/en-ug/davidv-hymt2_xxxxxxxxRxSxxxxxxxxxxA/exported/model.enug.intgemm.alphas.bin.gz",
    "size": 24223157
   },
   {
    "path": "models/en-ug/davidv-hymt2_xxxxxxxxRxSxxxxxxxxxxA/exported/lex.50.50.enug.s2t.bin.gz",
    "size": 990376
   },
   {
    "path": "models/en-ug/davidv-hymt2_xxxxxxxxRxSxxxxxxxxxxA/exported/vocab.enug.spm.gz",
    "size": 406290
   }
  ]
 },
 {
  "pair": "en-uk",
  "from": "en",
  "to": "uk",
  "arch": "base-memory",
  "comet": 0.8785,
  "modelSha256": "ed8bb4a811e1c45a259e91052080d25e5c8b4e2df0e59cb1521c04a57855ef97",
  "files": [
   {
    "path": "models/en-uk/docmt-vocab_a2OVwdI-Sg-SBZ_0Joqb0w/exported/model.enuk.intgemm.alphas.bin.gz",
    "size": 22864374
   },
   {
    "path": "models/en-uk/docmt-vocab_a2OVwdI-Sg-SBZ_0Joqb0w/exported/lex.50.50.enuk.s2t.bin.gz",
    "size": 1564122
   },
   {
    "path": "models/en-uk/docmt-vocab_a2OVwdI-Sg-SBZ_0Joqb0w/exported/vocab.enuk.spm.gz",
    "size": 436850
   }
  ]
 },
 {
  "pair": "en-ur",
  "from": "en",
  "to": "ur",
  "arch": "base-memory",
  "comet": 0.8316,
  "modelSha256": "0c29a5776a42ccb68f7969f41e64c0cd7a16ff00a5bfed0ed2809039febc202e",
  "files": [
   {
    "path": "models/en-ur/indictrans2_SUOSu0mESlOMc6IkS5_3sQ/exported/model.enur.intgemm.alphas.bin.gz",
    "size": 22684591
   },
   {
    "path": "models/en-ur/indictrans2_SUOSu0mESlOMc6IkS5_3sQ/exported/lex.50.50.enur.s2t.bin.gz",
    "size": 1498625
   },
   {
    "path": "models/en-ur/indictrans2_SUOSu0mESlOMc6IkS5_3sQ/exported/vocab.enur.spm.gz",
    "size": 417745
   }
  ]
 },
 {
  "pair": "en-vi",
  "from": "en",
  "to": "vi",
  "arch": "base-memory",
  "comet": 0.8712,
  "modelSha256": "04fa6044593a404c2aa02b3096f203880852df6f8f41e5eb966ed9f2b4366737",
  "files": [
   {
    "path": "models/en-vi/test_prompsit_Ep8JhBQ3QRizDT91JVy8KQ/exported/model.envi.intgemm.alphas.bin.gz",
    "size": 24244705
   },
   {
    "path": "models/en-vi/test_prompsit_Ep8JhBQ3QRizDT91JVy8KQ/exported/lex.50.50.envi.s2t.bin.gz",
    "size": 2246027
   },
   {
    "path": "models/en-vi/test_prompsit_Ep8JhBQ3QRizDT91JVy8KQ/exported/vocab.envi.spm.gz",
    "size": 400183
   }
  ]
 },
 {
  "pair": "en-zh",
  "from": "en",
  "to": "zh",
  "arch": "base-memory",
  "comet": 0.8628,
  "modelSha256": "4e5accc141373565ddc8fa1565bceaa8d0c3482a82cab8131c719ebcc6c2157c",
  "files": [
   {
    "path": "models/en-zh/llmaat_finetune10M_qe8_f2_ByQcSxGXQRqGi-UTxYE43g/exported/model.enzh.intgemm.alphas.bin.gz",
    "size": 33375922
   },
   {
    "path": "models/en-zh/llmaat_finetune10M_qe8_f2_ByQcSxGXQRqGi-UTxYE43g/exported/lex.50.50.enzh.s2t.bin.gz",
    "size": 2536039
   },
   {
    "path": "models/en-zh/llmaat_finetune10M_qe8_f2_ByQcSxGXQRqGi-UTxYE43g/exported/srcvocab.enzh.spm.gz",
    "size": 407784
   },
   {
    "path": "models/en-zh/llmaat_finetune10M_qe8_f2_ByQcSxGXQRqGi-UTxYE43g/exported/trgvocab.enzh.spm.gz",
    "size": 425748
   }
  ]
 },
 {
  "pair": "en-zh_hant",
  "from": "en",
  "to": "zh_hant",
  "arch": "base-memory",
  "comet": 0.8697,
  "modelSha256": "559ab90d723a58c1f1e2ab7cc12137bc667af5ba3e325e3eb30b5cdc930db520",
  "files": [
   {
    "path": "models/en-zh_hant/zh_hant_llmaat_finetune10M_qe8_f2_aQ8azdOMQOSBVjBDOVDIZQ/exported/model.enzh_hant.intgemm.alphas.bin.gz",
    "size": 33291007
   },
   {
    "path": "models/en-zh_hant/zh_hant_llmaat_finetune10M_qe8_f2_aQ8azdOMQOSBVjBDOVDIZQ/exported/lex.50.50.enzh_hant.s2t.bin.gz",
    "size": 2290215
   },
   {
    "path": "models/en-zh_hant/zh_hant_llmaat_finetune10M_qe8_f2_aQ8azdOMQOSBVjBDOVDIZQ/exported/srcvocab.enzh_hant.spm.gz",
    "size": 404976
   },
   {
    "path": "models/en-zh_hant/zh_hant_llmaat_finetune10M_qe8_f2_aQ8azdOMQOSBVjBDOVDIZQ/exported/trgvocab.enzh_hant.spm.gz",
    "size": 416659
   }
  ]
 },
 {
  "pair": "es-en",
  "from": "es",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8572,
  "modelSha256": "4aed7734152ae0045d1a69ae49c86cfda18f53c61f90e95e1d1de1c7c7c3b033",
  "files": [
   {
    "path": "models/es-en/retrain_hr_HbNjJ60BTwmVTbhfFxuduA/exported/model.esen.intgemm.alphas.bin.gz",
    "size": 23288494
   },
   {
    "path": "models/es-en/retrain_hr_HbNjJ60BTwmVTbhfFxuduA/exported/lex.50.50.esen.s2t.bin.gz",
    "size": 2543246
   },
   {
    "path": "models/es-en/retrain_hr_HbNjJ60BTwmVTbhfFxuduA/exported/vocab.esen.spm.gz",
    "size": 409312
   }
  ]
 },
 {
  "pair": "et-en",
  "from": "et",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8812,
  "modelSha256": "df844b3a6df906b2e0682fb7765694f35b351854db00f964896d9c8c365fbff3",
  "files": [
   {
    "path": "models/et-en/retrain_hr_RNXxp-Q9Q4GRExCoMAT77Q/exported/model.eten.intgemm.alphas.bin.gz",
    "size": 22785077
   },
   {
    "path": "models/et-en/retrain_hr_RNXxp-Q9Q4GRExCoMAT77Q/exported/lex.50.50.eten.s2t.bin.gz",
    "size": 2321326
   },
   {
    "path": "models/et-en/retrain_hr_RNXxp-Q9Q4GRExCoMAT77Q/exported/vocab.eten.spm.gz",
    "size": 414262
   }
  ]
 },
 {
  "pair": "eu-en",
  "from": "eu",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8617,
  "modelSha256": "f0a31e26b381d6340b069da4d505e11d18ac91e42f0189d37ed5fe6aa3685ed4",
  "files": [
   {
    "path": "models/eu-en/euen-finetranslations_Blfz7PCVT4qOGYPj9q6oMg/exported/model.euen.intgemm.alphas.bin.gz",
    "size": 23241057
   },
   {
    "path": "models/eu-en/euen-finetranslations_Blfz7PCVT4qOGYPj9q6oMg/exported/lex.50.50.euen.s2t.bin.gz",
    "size": 1896953
   },
   {
    "path": "models/eu-en/euen-finetranslations_Blfz7PCVT4qOGYPj9q6oMg/exported/vocab.euen.spm.gz",
    "size": 412669
   }
  ]
 },
 {
  "pair": "fa-en",
  "from": "fa",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8574,
  "modelSha256": "aa326306c177e11129de5bfeba518abc499c0b6005492766748a9c9ea6f4c712",
  "files": [
   {
    "path": "models/fa-en/h1-2025_dyvKzoMQToKWHx7bbP-TtQ/exported/model.faen.intgemm.alphas.bin.gz",
    "size": 13071390
   },
   {
    "path": "models/fa-en/h1-2025_dyvKzoMQToKWHx7bbP-TtQ/exported/lex.50.50.faen.s2t.bin.gz",
    "size": 1939291
   },
   {
    "path": "models/fa-en/h1-2025_dyvKzoMQToKWHx7bbP-TtQ/exported/vocab.faen.spm.gz",
    "size": 416123
   }
  ]
 },
 {
  "pair": "fi-en",
  "from": "fi",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8864,
  "modelSha256": "e3887341f18bcc7787d9b59eb1229b56eefce18d49b7ebf1e62c55d65a377321",
  "files": [
   {
    "path": "models/fi-en/retrain_hr_C7-zSzS7Tm6zkOfVP7k0Gw/exported/model.fien.intgemm.alphas.bin.gz",
    "size": 22935246
   },
   {
    "path": "models/fi-en/retrain_hr_C7-zSzS7Tm6zkOfVP7k0Gw/exported/lex.50.50.fien.s2t.bin.gz",
    "size": 2580517
   },
   {
    "path": "models/fi-en/retrain_hr_C7-zSzS7Tm6zkOfVP7k0Gw/exported/vocab.fien.spm.gz",
    "size": 414280
   }
  ]
 },
 {
  "pair": "fr-en",
  "from": "fr",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.886,
  "modelSha256": "15f997bc0d13808b0b0fbd0786e684a3c8a52adcd8071844b76123fdacbf2b90",
  "files": [
   {
    "path": "models/fr-en/retrain_hr_EFgIftH_RrCyzl5gjemVNg/exported/model.fren.intgemm.alphas.bin.gz",
    "size": 23175075
   },
   {
    "path": "models/fr-en/retrain_hr_EFgIftH_RrCyzl5gjemVNg/exported/lex.50.50.fren.s2t.bin.gz",
    "size": 2649934
   },
   {
    "path": "models/fr-en/retrain_hr_EFgIftH_RrCyzl5gjemVNg/exported/vocab.fren.spm.gz",
    "size": 409706
   }
  ]
 },
 {
  "pair": "gl-en",
  "from": "gl",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.873,
  "modelSha256": "7e8ea0279166c72b0b430327533c643a88f26e80e4a9f9f294244a84213f3e6d",
  "files": [
   {
    "path": "models/gl-en/gl-finetranslations_M9yGl6Y4Q5ysCI8bqEZfTQ/exported/model.glen.intgemm.alphas.bin.gz",
    "size": 23054964
   },
   {
    "path": "models/gl-en/gl-finetranslations_M9yGl6Y4Q5ysCI8bqEZfTQ/exported/lex.50.50.glen.s2t.bin.gz",
    "size": 2191952
   },
   {
    "path": "models/gl-en/gl-finetranslations_M9yGl6Y4Q5ysCI8bqEZfTQ/exported/vocab.glen.spm.gz",
    "size": 410400
   }
  ]
 },
 {
  "pair": "gu-en",
  "from": "gu",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8695,
  "modelSha256": "7b16e4e64f2776c73d87db01922c091738566b6a6092a42488cbaee1385cb4ab",
  "files": [
   {
    "path": "models/gu-en/h1-2025_AbHCTUgSSguJ1-Pq-XLnVA/exported/model.guen.intgemm.alphas.bin.gz",
    "size": 12917932
   },
   {
    "path": "models/gu-en/h1-2025_AbHCTUgSSguJ1-Pq-XLnVA/exported/lex.50.50.guen.s2t.bin.gz",
    "size": 2028621
   },
   {
    "path": "models/gu-en/h1-2025_AbHCTUgSSguJ1-Pq-XLnVA/exported/vocab.guen.spm.gz",
    "size": 435011
   }
  ]
 },
 {
  "pair": "hbs-en",
  "from": "hbs",
  "to": "en",
  "arch": "base-memory",
  "modelSha256": "744c61ec0b987c44717f192fcebda7c2a1ac34f5cbfb56672771d28ff79c82c7",
  "files": [
   {
    "path": "models/hbs-en/hbs_d85wHYN_SUmGIqekvLSNjA/exported/model.hbsen.intgemm.alphas.bin.gz",
    "size": 22949263
   },
   {
    "path": "models/hbs-en/hbs_d85wHYN_SUmGIqekvLSNjA/exported/lex.50.50.hbsen.s2t.bin.gz",
    "size": 2578631
   },
   {
    "path": "models/hbs-en/hbs_d85wHYN_SUmGIqekvLSNjA/exported/vocab.hbsen.spm.gz",
    "size": 410336
   }
  ]
 },
 {
  "pair": "he-en",
  "from": "he",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8573,
  "modelSha256": "7291cab3ec483b8cf524da96201fe947dca8c550132be21a06badeb946b5c079",
  "files": [
   {
    "path": "models/he-en/h1-2025_IZKPrf3xQaKu56F3zmH0cw/exported/model.heen.intgemm.alphas.bin.gz",
    "size": 12999905
   },
   {
    "path": "models/he-en/h1-2025_IZKPrf3xQaKu56F3zmH0cw/exported/lex.50.50.heen.s2t.bin.gz",
    "size": 2232949
   },
   {
    "path": "models/he-en/h1-2025_IZKPrf3xQaKu56F3zmH0cw/exported/vocab.heen.spm.gz",
    "size": 411769
   }
  ]
 },
 {
  "pair": "hi-en",
  "from": "hi",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8724,
  "modelSha256": "c82fd6ed3794b79fb9dde0718a22324502a408a9eca73497b5d0a4b8024ec6de",
  "files": [
   {
    "path": "models/hi-en/h1-2025_IcUQD-GbSJWB6WV08oDoEw/exported/model.hien.intgemm.alphas.bin.gz",
    "size": 12752013
   },
   {
    "path": "models/hi-en/h1-2025_IcUQD-GbSJWB6WV08oDoEw/exported/lex.50.50.hien.s2t.bin.gz",
    "size": 2319675
   },
   {
    "path": "models/hi-en/h1-2025_IcUQD-GbSJWB6WV08oDoEw/exported/vocab.hien.spm.gz",
    "size": 430096
   }
  ]
 },
 {
  "pair": "hu-en",
  "from": "hu",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8736,
  "modelSha256": "477d9ff69eaaf692e9c87b5bad681748f56da2f81b0dd393665c90f5d6f7d55e",
  "files": [
   {
    "path": "models/hu-en/next26_ehk9UNnTTNCsQ0eZhWcNXg/exported/model.huen.intgemm.alphas.bin.gz",
    "size": 22582446
   },
   {
    "path": "models/hu-en/next26_ehk9UNnTTNCsQ0eZhWcNXg/exported/lex.50.50.huen.s2t.bin.gz",
    "size": 2433968
   },
   {
    "path": "models/hu-en/next26_ehk9UNnTTNCsQ0eZhWcNXg/exported/vocab.huen.spm.gz",
    "size": 421716
   }
  ]
 },
 {
  "pair": "id-en",
  "from": "id",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8738,
  "modelSha256": "eeed3d8c2c78ec7011b31b2419e1d2dfdf2a7cc0ee0dbb1fcd164c934cb5d328",
  "files": [
   {
    "path": "models/id-en/spring-2024_Yl0wXq-iQE6G9PpA3AQfcg/exported/model.iden.intgemm.alphas.bin.gz",
    "size": 13010657
   },
   {
    "path": "models/id-en/spring-2024_Yl0wXq-iQE6G9PpA3AQfcg/exported/lex.50.50.iden.s2t.bin.gz",
    "size": 1818222
   },
   {
    "path": "models/id-en/spring-2024_Yl0wXq-iQE6G9PpA3AQfcg/exported/vocab.iden.spm.gz",
    "size": 379859
   }
  ]
 },
 {
  "pair": "is-en",
  "from": "is",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8473,
  "modelSha256": "d2c285755d37f710458f1a49db5391a123e4e41ca7bd9829dd87cc61e4907ee6",
  "files": [
   {
    "path": "models/is-en/docmt-vocab_I4Fy2MnOQHSOT4SYlCjPWw/exported/model.isen.intgemm.alphas.bin.gz",
    "size": 23229378
   },
   {
    "path": "models/is-en/docmt-vocab_I4Fy2MnOQHSOT4SYlCjPWw/exported/lex.50.50.isen.s2t.bin.gz",
    "size": 2012853
   },
   {
    "path": "models/is-en/docmt-vocab_I4Fy2MnOQHSOT4SYlCjPWw/exported/vocab.isen.spm.gz",
    "size": 412304
   }
  ]
 },
 {
  "pair": "it-en",
  "from": "it",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8691,
  "modelSha256": "21b70978ce2f3b4da7a06b5de86a09abe3acd30b9eee1b2ebb3582b9bad790bf",
  "files": [
   {
    "path": "models/it-en/retrain_hr_d1nPDwVeSD6t-HdtWA4xNg/exported/model.iten.intgemm.alphas.bin.gz",
    "size": 23301774
   },
   {
    "path": "models/it-en/retrain_hr_d1nPDwVeSD6t-HdtWA4xNg/exported/lex.50.50.iten.s2t.bin.gz",
    "size": 2532929
   },
   {
    "path": "models/it-en/retrain_hr_d1nPDwVeSD6t-HdtWA4xNg/exported/vocab.iten.spm.gz",
    "size": 407598
   }
  ]
 },
 {
  "pair": "ja-en",
  "from": "ja",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.862,
  "modelSha256": "3a603e20bfe1be86071913f9e23ab5129075bc0a8490151020ac4821e4f17302",
  "files": [
   {
    "path": "models/ja-en/cjk_retrain_base-memory_NLRJLD_pQFyrvgKtbie2nA/exported/model.jaen.intgemm.alphas.bin.gz",
    "size": 32577435
   },
   {
    "path": "models/ja-en/cjk_retrain_base-memory_NLRJLD_pQFyrvgKtbie2nA/exported/lex.50.50.jaen.s2t.bin.gz",
    "size": 4819610
   },
   {
    "path": "models/ja-en/cjk_retrain_base-memory_NLRJLD_pQFyrvgKtbie2nA/exported/vocab.jaen.spm.gz",
    "size": 746616
   }
  ]
 },
 {
  "pair": "kn-en",
  "from": "kn",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8434,
  "modelSha256": "49e8d3bd794b098047f7b177d9d0e6d3e49ac798c2b75bc132149cb46c5bfbfd",
  "files": [
   {
    "path": "models/kn-en/h1-2025_Ql24XjW0Sp-zWsmLrV5TGQ/exported/model.knen.intgemm.alphas.bin.gz",
    "size": 13077357
   },
   {
    "path": "models/kn-en/h1-2025_Ql24XjW0Sp-zWsmLrV5TGQ/exported/lex.50.50.knen.s2t.bin.gz",
    "size": 2128860
   },
   {
    "path": "models/kn-en/h1-2025_Ql24XjW0Sp-zWsmLrV5TGQ/exported/vocab.knen.spm.gz",
    "size": 450324
   }
  ]
 },
 {
  "pair": "ko-en",
  "from": "ko",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8635,
  "modelSha256": "7cb30cbc0a86e242084756445268a2346136771c92b884d9b4ebb077f67d5507",
  "files": [
   {
    "path": "models/ko-en/cjk_retrain_base-memory_QgYNtG3BTzKBFSV1wl06Pg/exported/model.koen.intgemm.alphas.bin.gz",
    "size": 32152814
   },
   {
    "path": "models/ko-en/cjk_retrain_base-memory_QgYNtG3BTzKBFSV1wl06Pg/exported/lex.50.50.koen.s2t.bin.gz",
    "size": 4381854
   },
   {
    "path": "models/ko-en/cjk_retrain_base-memory_QgYNtG3BTzKBFSV1wl06Pg/exported/vocab.koen.spm.gz",
    "size": 706864
   }
  ]
 },
 {
  "pair": "lt-en",
  "from": "lt",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8365,
  "modelSha256": "0aa4571ede6f68db2f14d2662875b4d2e6323aeccd75e3b4377ab9072a22db70",
  "files": [
   {
    "path": "models/lt-en/spring-2024_aAroslw9Ru-c5cam6SvLBg/exported/model.lten.intgemm.alphas.bin.gz",
    "size": 12571257
   },
   {
    "path": "models/lt-en/spring-2024_aAroslw9Ru-c5cam6SvLBg/exported/lex.50.50.lten.s2t.bin.gz",
    "size": 2308876
   },
   {
    "path": "models/lt-en/spring-2024_aAroslw9Ru-c5cam6SvLBg/exported/vocab.lten.spm.gz",
    "size": 403960
   }
  ]
 },
 {
  "pair": "lv-en",
  "from": "lv",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8502,
  "modelSha256": "7a96dd363ae9b4485aa254ddbff042223a565a20bfe5ba0ba29b94d8ded0406a",
  "files": [
   {
    "path": "models/lv-en/spring-2024_fkUrjGNcQiWrTQ5BcYbkgg/exported/model.lven.intgemm.alphas.bin.gz",
    "size": 12689153
   },
   {
    "path": "models/lv-en/spring-2024_fkUrjGNcQiWrTQ5BcYbkgg/exported/lex.50.50.lven.s2t.bin.gz",
    "size": 2131786
   },
   {
    "path": "models/lv-en/spring-2024_fkUrjGNcQiWrTQ5BcYbkgg/exported/vocab.lven.spm.gz",
    "size": 407237
   }
  ]
 },
 {
  "pair": "ml-en",
  "from": "ml",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8485,
  "modelSha256": "5480719a5a8ac43acdf28db1c89a4d60837a475e1120ea0c4e021c4d5b7e6fd6",
  "files": [
   {
    "path": "models/ml-en/h1-2025_Ahkzk6jNTAut7rz6laKkGQ/exported/model.mlen.intgemm.alphas.bin.gz",
    "size": 12792306
   },
   {
    "path": "models/ml-en/h1-2025_Ahkzk6jNTAut7rz6laKkGQ/exported/lex.50.50.mlen.s2t.bin.gz",
    "size": 2296381
   },
   {
    "path": "models/ml-en/h1-2025_Ahkzk6jNTAut7rz6laKkGQ/exported/vocab.mlen.spm.gz",
    "size": 454911
   }
  ]
 },
 {
  "pair": "mr-en",
  "from": "mr",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8641,
  "modelSha256": "7e4ce4102d159b1d0154193859ee36e26232ad6b1bc656fd9de23ebf530d67b0",
  "files": [
   {
    "path": "models/mr-en/indictrans2_TZJkvk4_Qy6353ek8nD7cw/exported/model.mren.intgemm.alphas.bin.gz",
    "size": 22289099
   },
   {
    "path": "models/mr-en/indictrans2_TZJkvk4_Qy6353ek8nD7cw/exported/lex.50.50.mren.s2t.bin.gz",
    "size": 2327949
   },
   {
    "path": "models/mr-en/indictrans2_TZJkvk4_Qy6353ek8nD7cw/exported/vocab.mren.spm.gz",
    "size": 443184
   }
  ]
 },
 {
  "pair": "ms-en",
  "from": "ms",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8658,
  "modelSha256": "db5c9415591f8a35c5c72046227b9c9398acade5df8afb5e6ac9f11f7d6650d5",
  "files": [
   {
    "path": "models/ms-en/h1-2025_afzwIUAqQRWx5PtvozOHnw/exported/model.msen.intgemm.alphas.bin.gz",
    "size": 12538542
   },
   {
    "path": "models/ms-en/h1-2025_afzwIUAqQRWx5PtvozOHnw/exported/lex.50.50.msen.s2t.bin.gz",
    "size": 2141259
   },
   {
    "path": "models/ms-en/h1-2025_afzwIUAqQRWx5PtvozOHnw/exported/vocab.msen.spm.gz",
    "size": 403877
   }
  ]
 },
 {
  "pair": "nb-en",
  "from": "nb",
  "to": "en",
  "arch": "tiny",
  "comet": 0.896,
  "modelSha256": "00ab7b969156f6c948be59dad4755e47a24eeb31aa39f02f1de7bce43081cc2a",
  "files": [
   {
    "path": "models/nb-en/h1-2025_YKogHXi6Q4es3P7fEWEaBw/exported/model.nben.intgemm.alphas.bin.gz",
    "size": 13193689
   },
   {
    "path": "models/nb-en/h1-2025_YKogHXi6Q4es3P7fEWEaBw/exported/lex.50.50.nben.s2t.bin.gz",
    "size": 2308582
   },
   {
    "path": "models/nb-en/h1-2025_YKogHXi6Q4es3P7fEWEaBw/exported/vocab.nben.spm.gz",
    "size": 409135
   }
  ]
 },
 {
  "pair": "nl-en",
  "from": "nl",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8655,
  "modelSha256": "ff987741ff15a5d94fff16cbef28f2b0a85a6e9547d982fad60ac09d16d11270",
  "files": [
   {
    "path": "models/nl-en/retrain_hr_JbTCb42HREGvK8d6aOCjFQ/exported/model.nlen.intgemm.alphas.bin.gz",
    "size": 22647743
   },
   {
    "path": "models/nl-en/retrain_hr_JbTCb42HREGvK8d6aOCjFQ/exported/lex.50.50.nlen.s2t.bin.gz",
    "size": 2616098
   },
   {
    "path": "models/nl-en/retrain_hr_JbTCb42HREGvK8d6aOCjFQ/exported/vocab.nlen.spm.gz",
    "size": 410222
   }
  ]
 },
 {
  "pair": "no-en",
  "from": "no",
  "to": "en",
  "arch": "tiny",
  "comet": 0.896,
  "modelSha256": "00ab7b969156f6c948be59dad4755e47a24eeb31aa39f02f1de7bce43081cc2a",
  "files": [
   {
    "path": "models/no-en/h1-2025_YKogHXi6Q4es3P7fEWEaBw/exported/model.noen.intgemm.alphas.bin.gz",
    "size": 13193689
   },
   {
    "path": "models/no-en/h1-2025_YKogHXi6Q4es3P7fEWEaBw/exported/lex.50.50.noen.s2t.bin.gz",
    "size": 2308582
   },
   {
    "path": "models/no-en/h1-2025_YKogHXi6Q4es3P7fEWEaBw/exported/vocab.noen.spm.gz",
    "size": 409135
   }
  ]
 },
 {
  "pair": "pl-en",
  "from": "pl",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8469,
  "modelSha256": "06dbab3baa3bbceab746bc6a3bba807878f38536382c03acddf59d3edf3b5d94",
  "files": [
   {
    "path": "models/pl-en/retrain_hr_HLLa6ZwsSomB0kyBr7Iz6w/exported/model.plen.intgemm.alphas.bin.gz",
    "size": 22630393
   },
   {
    "path": "models/pl-en/retrain_hr_HLLa6ZwsSomB0kyBr7Iz6w/exported/lex.50.50.plen.s2t.bin.gz",
    "size": 2489764
   },
   {
    "path": "models/pl-en/retrain_hr_HLLa6ZwsSomB0kyBr7Iz6w/exported/vocab.plen.spm.gz",
    "size": 413194
   }
  ]
 },
 {
  "pair": "pt-en",
  "from": "pt",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8871,
  "modelSha256": "7b854f1ec5a485dd33efd7c1bc01dd7d5a57f566957c5e47722af333f0ce9157",
  "files": [
   {
    "path": "models/pt-en/retrain_hr_drxrs5bGSsOWvfK9lyZISw/exported/model.pten.intgemm.alphas.bin.gz",
    "size": 22700409
   },
   {
    "path": "models/pt-en/retrain_hr_drxrs5bGSsOWvfK9lyZISw/exported/lex.50.50.pten.s2t.bin.gz",
    "size": 2487847
   },
   {
    "path": "models/pt-en/retrain_hr_drxrs5bGSsOWvfK9lyZISw/exported/vocab.pten.spm.gz",
    "size": 408686
   }
  ]
 },
 {
  "pair": "ro-en",
  "from": "ro",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8773,
  "modelSha256": "e7542557fc6dbafacddae7b48e67fcdb07bd67b3fb55a76139edf366eca5dbdb",
  "files": [
   {
    "path": "models/ro-en/spring-2024_RwH0W_MDRK2BmZA6VzAmBg/exported/model.roen.intgemm.alphas.bin.gz",
    "size": 12722200
   },
   {
    "path": "models/ro-en/spring-2024_RwH0W_MDRK2BmZA6VzAmBg/exported/lex.50.50.roen.s2t.bin.gz",
    "size": 2159556
   },
   {
    "path": "models/ro-en/spring-2024_RwH0W_MDRK2BmZA6VzAmBg/exported/vocab.roen.spm.gz",
    "size": 396717
   }
  ]
 },
 {
  "pair": "ru-en",
  "from": "ru",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8497,
  "modelSha256": "aa0efa194b3dbd2da129ba0b8db8ef139126cb0914e57072f62061294746f1e2",
  "files": [
   {
    "path": "models/ru-en/next26_RSpwfHrcSUC_rKTnhOEXzw/exported/model.ruen.intgemm.alphas.bin.gz",
    "size": 22805722
   },
   {
    "path": "models/ru-en/next26_RSpwfHrcSUC_rKTnhOEXzw/exported/lex.50.50.ruen.s2t.bin.gz",
    "size": 2139703
   },
   {
    "path": "models/ru-en/next26_RSpwfHrcSUC_rKTnhOEXzw/exported/vocab.ruen.spm.gz",
    "size": 441622
   }
  ]
 },
 {
  "pair": "sk-en",
  "from": "sk",
  "to": "en",
  "arch": "tiny",
  "comet": 0.856,
  "modelSha256": "1686f94838ace314719e945606a09a66dafd40847dd3fd352ad3f7a969aac62f",
  "files": [
   {
    "path": "models/sk-en/spring-2024_TD01UwWXRKacv3wnYeVKbg/exported/model.sken.intgemm.alphas.bin.gz",
    "size": 12821519
   },
   {
    "path": "models/sk-en/spring-2024_TD01UwWXRKacv3wnYeVKbg/exported/lex.50.50.sken.s2t.bin.gz",
    "size": 2348184
   },
   {
    "path": "models/sk-en/spring-2024_TD01UwWXRKacv3wnYeVKbg/exported/vocab.sken.spm.gz",
    "size": 405122
   }
  ]
 },
 {
  "pair": "sl-en",
  "from": "sl",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8601,
  "modelSha256": "9d15df58b60048366de4f7b6e727157ffdaea3a0fd1c1759ce232b057e2f991c",
  "files": [
   {
    "path": "models/sl-en/h1-2025_TCeLyjkQRL2YbTXrUhTlAg/exported/model.slen.intgemm.alphas.bin.gz",
    "size": 23730414
   },
   {
    "path": "models/sl-en/h1-2025_TCeLyjkQRL2YbTXrUhTlAg/exported/lex.50.50.slen.s2t.bin.gz",
    "size": 2138548
   },
   {
    "path": "models/sl-en/h1-2025_TCeLyjkQRL2YbTXrUhTlAg/exported/vocab.slen.spm.gz",
    "size": 398535
   }
  ]
 },
 {
  "pair": "sq-en",
  "from": "sq",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8623,
  "modelSha256": "4b0ce319e7c8f7e1836ce18cb6522c83268e8cff54f2a7f5dcef270250a44475",
  "files": [
   {
    "path": "models/sq-en/h1-2025_I8xy7KMeQoe3mMEV3umzfQ/exported/model.sqen.intgemm.alphas.bin.gz",
    "size": 12593638
   },
   {
    "path": "models/sq-en/h1-2025_I8xy7KMeQoe3mMEV3umzfQ/exported/lex.50.50.sqen.s2t.bin.gz",
    "size": 2165940
   },
   {
    "path": "models/sq-en/h1-2025_I8xy7KMeQoe3mMEV3umzfQ/exported/vocab.sqen.spm.gz",
    "size": 410423
   }
  ]
 },
 {
  "pair": "sv-en",
  "from": "sv",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8855,
  "modelSha256": "92d79e2725718b84aed486473bdfcbe6bba3e7094922d4bead8a121cfa346372",
  "files": [
   {
    "path": "models/sv-en/spring-2024_ObaRXwXeSW6HA_-J5_dE-g/exported/model.sven.intgemm.alphas.bin.gz",
    "size": 12847259
   },
   {
    "path": "models/sv-en/spring-2024_ObaRXwXeSW6HA_-J5_dE-g/exported/lex.50.50.sven.s2t.bin.gz",
    "size": 2165215
   },
   {
    "path": "models/sv-en/spring-2024_ObaRXwXeSW6HA_-J5_dE-g/exported/vocab.sven.spm.gz",
    "size": 397625
   }
  ]
 },
 {
  "pair": "ta-en",
  "from": "ta",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8425,
  "modelSha256": "5413fca6c35cd9c50157df1ebd425d6ca02713bfedc1ba7e5fb3050a437b13b6",
  "files": [
   {
    "path": "models/ta-en/next26_dwRqBIcMSDG7drW2_xDIMA/exported/model.taen.intgemm.alphas.bin.gz",
    "size": 23526938
   },
   {
    "path": "models/ta-en/next26_dwRqBIcMSDG7drW2_xDIMA/exported/lex.50.50.taen.s2t.bin.gz",
    "size": 2410364
   },
   {
    "path": "models/ta-en/next26_dwRqBIcMSDG7drW2_xDIMA/exported/vocab.taen.spm.gz",
    "size": 451486
   }
  ]
 },
 {
  "pair": "te-en",
  "from": "te",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8507,
  "modelSha256": "e2ec7b13ba6148eba309244ee17dc935f1b71e95bbf57154216f6247877abb7e",
  "files": [
   {
    "path": "models/te-en/h1-2025_YEapi_rWRsSUVTqbBTqupw/exported/model.teen.intgemm.alphas.bin.gz",
    "size": 13202063
   },
   {
    "path": "models/te-en/h1-2025_YEapi_rWRsSUVTqbBTqupw/exported/lex.50.50.teen.s2t.bin.gz",
    "size": 2209444
   },
   {
    "path": "models/te-en/h1-2025_YEapi_rWRsSUVTqbBTqupw/exported/vocab.teen.spm.gz",
    "size": 448555
   }
  ]
 },
 {
  "pair": "th-en",
  "from": "th",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8649,
  "modelSha256": "f70a501324743668b031bee19cd001a66839e8e5dfc0b4a1c44d5ea99d4e8d66",
  "files": [
   {
    "path": "models/th-en/new-opuscleaner-en-th_aIiNAAZbRny4ODcYGOMlEA/exported/model.then.intgemm.alphas.bin.gz",
    "size": 22974117
   },
   {
    "path": "models/th-en/new-opuscleaner-en-th_aIiNAAZbRny4ODcYGOMlEA/exported/lex.50.50.then.s2t.bin.gz",
    "size": 2239323
   },
   {
    "path": "models/th-en/new-opuscleaner-en-th_aIiNAAZbRny4ODcYGOMlEA/exported/vocab.then.spm.gz",
    "size": 451231
   }
  ]
 },
 {
  "pair": "tl-en",
  "from": "tl",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8541,
  "modelSha256": "be2e4b60b2be35d8f32e3f68f0a3a567e6a4a27c521d5a9fd6017d1e47599e37",
  "files": [
   {
    "path": "models/tl-en/next26-nllb-bc09_d-OV7HWbQLiAMXe-r1_EoA/exported/model.tlen.intgemm.alphas.bin.gz",
    "size": 23110247
   },
   {
    "path": "models/tl-en/next26-nllb-bc09_d-OV7HWbQLiAMXe-r1_EoA/exported/lex.50.50.tlen.s2t.bin.gz",
    "size": 2546344
   },
   {
    "path": "models/tl-en/next26-nllb-bc09_d-OV7HWbQLiAMXe-r1_EoA/exported/vocab.tlen.spm.gz",
    "size": 408906
   }
  ]
 },
 {
  "pair": "tr-en",
  "from": "tr",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8656,
  "modelSha256": "bd18594ac5a7f1d9997e7ea5bd80272082219cf8b1ce604766e4f207eb86abbf",
  "files": [
   {
    "path": "models/tr-en/statmt_xxxxxxxxRxSxxxxxxxxxxA/exported/model.tren.intgemm.alphas.bin.gz",
    "size": 12362908
   },
   {
    "path": "models/tr-en/statmt_xxxxxxxxRxSxxxxxxxxxxA/exported/lex.50.50.tren.s2t.bin.gz",
    "size": 2470683
   },
   {
    "path": "models/tr-en/statmt_xxxxxxxxRxSxxxxxxxxxxA/exported/vocab.tren.spm.gz",
    "size": 409060
   }
  ]
 },
 {
  "pair": "ug-en",
  "from": "ug",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8391,
  "modelSha256": "ffc0db5c5de708fb4dd6440b1d6b1e4645ad48a8963d98d9240aec8bb044d0f9",
  "files": [
   {
    "path": "models/ug-en/davidv-hymt2_xxxxxxxxRxSxxxxxxxxxxA/exported/model.ugen.intgemm.alphas.bin.gz",
    "size": 23536190
   },
   {
    "path": "models/ug-en/davidv-hymt2_xxxxxxxxRxSxxxxxxxxxxA/exported/lex.50.50.ugen.s2t.bin.gz",
    "size": 1702175
   },
   {
    "path": "models/ug-en/davidv-hymt2_xxxxxxxxRxSxxxxxxxxxxA/exported/vocab.ugen.spm.gz",
    "size": 406295
   }
  ]
 },
 {
  "pair": "uk-en",
  "from": "uk",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8463,
  "modelSha256": "2e7b8bc9d2569d8b4ae244e964cdc343a0aa3735cc83ecb664be84a37cb45f48",
  "files": [
   {
    "path": "models/uk-en/spring-2024_WEPBsc-zQWSDn34b5KFscw/exported/model.uken.intgemm.alphas.bin.gz",
    "size": 12677432
   },
   {
    "path": "models/uk-en/spring-2024_WEPBsc-zQWSDn34b5KFscw/exported/lex.50.50.uken.s2t.bin.gz",
    "size": 1790588
   },
   {
    "path": "models/uk-en/spring-2024_WEPBsc-zQWSDn34b5KFscw/exported/vocab.uken.spm.gz",
    "size": 415266
   }
  ]
 },
 {
  "pair": "ur-en",
  "from": "ur",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8482,
  "modelSha256": "4915518d1699fb72c390603605d3ead9fb87a8c2f70092089a27df22a7c540d0",
  "files": [
   {
    "path": "models/ur-en/indictrans2-bt_UkKC_Ph4SVqxtSbkfmVM2g/exported/model.uren.intgemm.alphas.bin.gz",
    "size": 22876447
   },
   {
    "path": "models/ur-en/indictrans2-bt_UkKC_Ph4SVqxtSbkfmVM2g/exported/lex.50.50.uren.s2t.bin.gz",
    "size": 1833159
   },
   {
    "path": "models/ur-en/indictrans2-bt_UkKC_Ph4SVqxtSbkfmVM2g/exported/vocab.uren.spm.gz",
    "size": 418061
   }
  ]
 },
 {
  "pair": "vi-en",
  "from": "vi",
  "to": "en",
  "arch": "tiny",
  "comet": 0.8487,
  "modelSha256": "de4bf2b9ffb4d910e32720ec3a43655fb6f4062ce5219332f824fc1bdca7a5f4",
  "files": [
   {
    "path": "models/vi-en/spring-2024_Nc0SHbrgQaiFt4_FmKBXOA/exported/model.vien.intgemm.alphas.bin.gz",
    "size": 12914609
   },
   {
    "path": "models/vi-en/spring-2024_Nc0SHbrgQaiFt4_FmKBXOA/exported/lex.50.50.vien.s2t.bin.gz",
    "size": 1887658
   },
   {
    "path": "models/vi-en/spring-2024_Nc0SHbrgQaiFt4_FmKBXOA/exported/vocab.vien.spm.gz",
    "size": 375643
   }
  ]
 },
 {
  "pair": "zh-en",
  "from": "zh",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8596,
  "modelSha256": "5cd149601802fc8a18124a1c1306144dbbedc058630c4ddb2d53aa76fa9c7c06",
  "files": [
   {
    "path": "models/zh-en/cjk_retrain_base-memory_cNY_yaJCStGwnTeXgW8A5w/exported/model.zhen.intgemm.alphas.bin.gz",
    "size": 32726806
   },
   {
    "path": "models/zh-en/cjk_retrain_base-memory_cNY_yaJCStGwnTeXgW8A5w/exported/lex.50.50.zhen.s2t.bin.gz",
    "size": 4822158
   },
   {
    "path": "models/zh-en/cjk_retrain_base-memory_cNY_yaJCStGwnTeXgW8A5w/exported/vocab.zhen.spm.gz",
    "size": 738862
   }
  ]
 },
 {
  "pair": "zh_hant-en",
  "from": "zh_hant",
  "to": "en",
  "arch": "base-memory",
  "comet": 0.8487,
  "modelSha256": "0aee91790894458f5d367551f6edcd4c9cb97852c34f221bcbf9f4701ebcf0cd",
  "files": [
   {
    "path": "models/zh_hant-en/zh_hant_openlid_zh_tw_lr0002_WJi5Ozi7SZWC6hgfD5GhTA/exported/model.zh_hanten.intgemm.alphas.bin.gz",
    "size": 33653648
   },
   {
    "path": "models/zh_hant-en/zh_hant_openlid_zh_tw_lr0002_WJi5Ozi7SZWC6hgfD5GhTA/exported/lex.50.50.zh_hanten.s2t.bin.gz",
    "size": 3268812
   },
   {
    "path": "models/zh_hant-en/zh_hant_openlid_zh_tw_lr0002_WJi5Ozi7SZWC6hgfD5GhTA/exported/srcvocab.zh_hanten.spm.gz",
    "size": 423691
   },
   {
    "path": "models/zh_hant-en/zh_hant_openlid_zh_tw_lr0002_WJi5Ozi7SZWC6hgfD5GhTA/exported/trgvocab.zh_hanten.spm.gz",
    "size": 408143
   }
  ]
 }
];
