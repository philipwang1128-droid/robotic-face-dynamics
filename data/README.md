# Recording and provenance

Source: Hu, Yuhang, Jiong Lin, Judah Goldfeder et al. (2026). [Learning realistic lip motions for humanoid face robots](https://doi.org/10.5061/dryad.j6q573nrc). Dryad, January 7 release. See the [associated paper](https://doi.org/10.1126/scirobotics.adx3017) for the original research.

These inputs come from `real_data.zip` (93,707,934 bytes). The original ZIP supplied for this analysis has SHA-256

```text
b75d2ead155d09e7eb5a7bffcc64b875d472f47b284ee764aa3343e102797be1
```

The repository includes **321 unchanged members**. It omits the full-resolution images, MP4 and unrelated archives. [SHA256SUMS](SHA256SUMS) covers each included file individually. Both local and ZIP loading compare the bytes against this manifest. A repacked ZIP with identical named inputs is sufficient.

| File | Contents |
|---|---|
| [action.csv](action.csv) | Whitespace-separated table, 320 rows, seven commands, no header. C1 through C7 are labels assigned here. C4 duplicates C3 and C6 duplicates C5 in the recording. |
| [128img](128img) | PNG crops numbered 0 through 319. The loader pairs numeric filenames with equally indexed rows. The array origin is at the upper left. |
| [Derived observations](../results/observations.csv) | Five distinct input signals, three contour estimates and one dark-pixel count. The derived measurements were computed here. |

**Reuse.** The deposited data are available under [CC0](https://creativecommons.org/publicdomain/zero/1.0/) under [Dryad's data reuse policy](https://datadryad.org/help/guides/reuse). Please credit the original researchers when using the recording. This statement covers the input data. Code and documentation in this repository are separate materials.

**Limits.** Row alignment is an analysis convention. The files do not supply an independent timestamp for each command or an actual actuator position trace. The estimated contour is in image pixels. The metric cannot be interpreted as mechanical tracking error, lip aperture, or performance on a different robot.
