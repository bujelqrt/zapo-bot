let locked = false

export const isLocked = () => locked

export const setLocked = (value) => {
    locked = Boolean(value)
    return locked
}
