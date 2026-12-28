(() => {
  // vendors/hex/src/packages/move-notation/move-notation.ts
  var parseMove = (move) => {
    const match = move.match(/^"?([a-z]{1,2})(\d{1,2})"?$/);
    if (match === null) {
      throw new Error(`Invalid move coords: "${move}", expected a move like "c2"`);
    }
    const [, letter, number] = match;
    const letterCol = letter.length === 1 ? letter.charCodeAt(0) - 97 : letter.charCodeAt(1) - 97 + 26 * (letter.charCodeAt(0) - 97 + 1);
    return {
      row: parseInt(number, 10) - 1,
      // "1" is 0
      col: letterCol
      // "a" is 0
    };
  };

  // vendors/hex/src/shared/game-engine/Board.ts
  var BOARD_DEFAULT_SIZE = 11;
  var Board = class _Board {
    constructor(size = BOARD_DEFAULT_SIZE) {
      this.size = size;
      this.hexes = Array(this.size).fill([]).map(() => Array(this.size).fill(null));
    }
    size;
    hexes;
    getSize() {
      return this.size;
    }
    static createFromGrid(hexes) {
      const board = new _Board(hexes.length);
      hexes.forEach((line, row) => {
        line.forEach((value, col) => {
          board.hexes[row][col] = value;
        });
      });
      return board;
    }
    getCells() {
      return this.hexes;
    }
    getCellsClone() {
      return this.hexes.map((row) => row.slice());
    }
    getCell(move) {
      const { row, col } = parseMove(move);
      return this.hexes[row][col];
    }
    isEmpty(move) {
      const { row, col } = parseMove(move);
      return this.hexes[row][col] === null;
    }
    containsCoords(row, col) {
      return row >= 0 && row < this.size && col >= 0 && col < this.size;
    }
    containsMove(move) {
      const { row, col } = parseMove(move);
      return row >= 0 && row < this.size && col >= 0 && col < this.size;
    }
    /**
     * Set a cell to a value.
     * Should call move() instead to play the game.
     */
    setCell(move, value) {
      const { row, col } = parseMove(move);
      this.hexes[row][col] = value;
    }
    /**
     * @param playerIndex Returns cell of side of which player
     * @param sideIndex Returns top/left or bottom/right
     */
    getSideCells(playerIndex, sideIndex) {
      const z = this.size - 1;
      return Array(this.size).fill(0).map(
        (_, i) => playerIndex === 0 ? sideIndex ? { row: z, col: i } : { row: 0, col: i } : sideIndex ? { row: i, col: z } : { row: i, col: 0 }
      );
    }
    calculateWinner() {
      if (this.hasPlayerConnection(0)) {
        return 0;
      }
      if (this.hasPlayerConnection(1)) {
        return 1;
      }
      return null;
    }
    hasPlayerConnection(playerIndex) {
      const hash = (cell) => cell.row + "_" + cell.col;
      const visited = {};
      const frontier = [];
      this.getSideCells(playerIndex, 0).forEach((cell) => {
        if (playerIndex === this.hexes[cell.row][cell.col]) {
          frontier.push(cell);
          visited[hash(cell)] = true;
        }
      });
      let current;
      while (current = frontier.shift()) {
        if (this.isCellOnSide(current, playerIndex, 1)) {
          return true;
        }
        this.getNeighboors(current, playerIndex).forEach((cell) => {
          if (!visited[hash(cell)]) {
            frontier.push(cell);
            visited[hash(cell)] = true;
          }
        });
      }
      return false;
    }
    flattenPath(pathItem) {
      const path = [];
      let current = pathItem;
      while (current) {
        path.unshift(current.cell);
        current = current.parent;
      }
      return path;
    }
    /**
     * Get list of cells of the winning path.
     * Can be null, even with a winner,
     * when winner has won on time or resignation by example.
     */
    getShortestWinningPath() {
      const winnerIndex = this.calculateWinner();
      if (winnerIndex === null) {
        return null;
      }
      const visited = {};
      const hash = (cell) => cell.row + "_" + cell.col;
      const pathHeads = this.getSideCells(winnerIndex, 0).filter((cell) => this.hexes[cell.row][cell.col] === winnerIndex).map((cell) => {
        visited[hash(cell)] = true;
        return {
          parent: null,
          cell
        };
      });
      let pathHead;
      while (pathHead = pathHeads.shift()) {
        if (this.isCellOnSide(pathHead.cell, winnerIndex, 1)) {
          return this.flattenPath(pathHead);
        }
        this.getNeighboors(pathHead.cell, winnerIndex).forEach((cell) => {
          if (!visited[hash(cell)]) {
            const pathItem = {
              parent: pathHead,
              cell
            };
            pathHeads.push(pathItem);
            visited[hash(cell)] = true;
          }
        });
      }
      return null;
    }
    isCellOnSide(cell, playerIndex, sideIndex) {
      const z = this.size - 1;
      return playerIndex === 0 ? sideIndex ? cell.row === z : cell.row === 0 : sideIndex ? cell.col === z : cell.col === 0;
    }
    /**
     * Get cells adjacents to a given cell.
     *
     * @param cell Given cell to get neighboors
     * @param playerIndex If null or 0 or 1 provided, get only neighboors with this value
     */
    getNeighboors(cell, playerIndex = void 0) {
      return [
        { row: cell.row, col: cell.col - 1 },
        { row: cell.row, col: cell.col + 1 },
        { row: cell.row - 1, col: cell.col },
        { row: cell.row - 1, col: cell.col + 1 },
        { row: cell.row + 1, col: cell.col },
        { row: cell.row + 1, col: cell.col - 1 }
      ].filter(
        (cell2) => this.containsCoords(cell2.row, cell2.col) && (playerIndex === void 0 || playerIndex === this.hexes[cell2.row][cell2.col])
      );
    }
  };

  // vendors/hex-board.ts
  window.pathForReview = (flat, n) => Board.createFromGrid(Array.from({ length: n }, (_, r) => flat.slice(r * n, r * n + n).map((v) => v ? v - 1 : null))).getShortestWinningPath()?.map(({ row, col }) => row * n + col);
})();
