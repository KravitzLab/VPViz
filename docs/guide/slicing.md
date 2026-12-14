# Slice data

## Which cells?

Choose a Cell population (neurons, astrocytes, etc.), then a more specific class if needed.

- **Shared cell classes:** broad labels aligned across studies. Useful for comparing datasets, not proof of equivalent cell types.
- **Original clusters:** source labels (regenerated for Ottenheimer).

## Filters

Sex and Sample use the available metadata; samples may be pooled animals or technical libraries.

Required detected genes keeps nuclei with nonzero counts for every listed gene. Excluded detected genes removes nuclei with detected counts for the listed genes. All filters apply together.

Watch the selected nucleus count. Percentages describe only the remaining nuclei. Reset clears filters. When switching datasets, check any warning about filters that could not be carried over.

[Things to watch out for](caveats.md)
