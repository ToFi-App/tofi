import { useState } from 'react'
import { View } from 'react-native'
import { CategoryCard } from '@/components/categories/CategoryCard'
import { packRows, type TileState } from '@/lib/home/categoryTiles'

const TILE_HEIGHT = 116
const TILE_GAP = 10

export interface GridTile {
  id: string
  name: string
  icon: string | null
  color: string
  spent: number
  budget: number | null
  state: TileState
  wide: boolean
}

interface TileRowsProps {
  tiles: GridTile[]
  columns: number
  /** The tile whose detail is showing beside the grid. */
  selectedId: string | null
  onSelect: (id: string) => void
}

/** Category tiles packed into rows (packRows), wide tiles spanning two columns. */
export function TileRows({ tiles, columns, selectedId, onSelect }: TileRowsProps) {
  const [width, setWidth] = useState(0)
  const tileWidth = (width - TILE_GAP * (columns - 1)) / columns
  return (
    <View style={{ gap: TILE_GAP }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {packRows(tiles, columns).map((row) => (
        <View key={row.map((t) => t.id).join('|')} className="flex-row" style={{ gap: TILE_GAP, height: TILE_HEIGHT }}>
          {width > 0
            ? row.map((tile) => (
                <CategoryCard
                  key={tile.id}
                  name={tile.name}
                  icon={tile.icon}
                  color={tile.color}
                  spent={tile.spent}
                  budget={tile.budget}
                  state={tile.state}
                  wide={tile.wide}
                  width={tile.wide ? tileWidth * 2 + TILE_GAP : tileWidth}
                  height={TILE_HEIGHT}
                  selected={tile.id === selectedId}
                  onPress={() => onSelect(tile.id)}
                />
              ))
            : null}
        </View>
      ))}
    </View>
  )
}
