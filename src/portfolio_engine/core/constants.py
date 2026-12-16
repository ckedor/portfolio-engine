from enum import IntEnum, StrEnum


class ASSET_FIXED_INCOME_TYPE(IntEnum):
    FIXED_RATE = 1
    INDEX_PLUS = 2
    PERC_INDEX = 3


class ASSET_TYPE(IntEnum):
    ETF = 1
    FII = 2
    TREASURY = 3
    STOCK = 4
    BDR = 5
    PREV = 6
    FI = 7
    CDB = 8
    DEB = 9
    CRI = 10
    CRA = 11
    REIT = 12
    CRIPTO = 13
    LCA = 14


class CURRENCY(IntEnum):
    BRL = 1
    USD = 2


class DividendKind(StrEnum):
    DIVIDEND = 'dividend'
    INTEREST_ON_EQUITY = 'interest_on_equity'
