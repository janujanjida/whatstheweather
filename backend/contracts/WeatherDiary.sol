// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, externalEuint32, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {SepoliaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title WeatherDiary - 使用 FHEVM 进行加密天气打卡
/// @notice 所有用户的打卡数据以密文形式存储，查询返回密文句柄；前端按 Zama 模板进行用户解密
contract WeatherDiary is SepoliaConfig {
    /// @dev 天气编码：例如 0=Sunny,1=Cloudy,2=Rain,3=Snow...（前端自行约定）
    /// 记录字段：时间戳（秒）与天气类型（uint32），可扩展为温度等（此处示例仅存必要字段）
    struct EncRecord {
        euint64 ts;      // 加密时间戳（秒）
        euint32 weather; // 加密天气编码
    }

    /// @dev 每个用户一组加密记录
    mapping(address => EncRecord[]) private _records;

    /// @notice 写入一条打卡记录（加密输入由前端生成）
    /// @param tsEnc 外部加密的时间戳（秒）
    /// @param weatherEnc 外部加密的天气编码（uint32）
    /// @param inputProof 加密输入的证明
    function addRecord(
        externalEuint64 tsEnc,
        externalEuint32 weatherEnc,
        bytes calldata inputProof
    ) external {
        // 将外部密文句柄转为内部可计算密文
        euint64 ts = FHE.fromExternal(tsEnc, inputProof);
        euint32 weather = FHE.fromExternal(weatherEnc, inputProof);

        _records[msg.sender].push(EncRecord({ts: ts, weather: weather}));

        // 授权：合约可继续访问；调用者可进行用户解密
        FHE.allowThis(ts);
        FHE.allow(ts, msg.sender);
        FHE.allowThis(weather);
        FHE.allow(weather, msg.sender);
    }

    /// @notice 返回调用者的加密记录数量
    function getMyRecordCount() external view returns (uint256) {
        return _records[msg.sender].length;
    }

    /// @notice 按索引返回调用者一条加密记录（两个密文句柄）
    /// @dev 前端拿到句柄后，走 Relayer SDK 的 userDecrypt 进行用户解密
    function getMyRecord(uint256 index) external view returns (euint64, euint32) {
        require(index < _records[msg.sender].length, "Index out of bounds");
        EncRecord storage r = _records[msg.sender][index];
        return (r.ts, r.weather);
    }

    /// @notice 批量获取调用者的加密记录（分页）
    /// @param offset 起始索引
    /// @param limit 最大返回数量
    function getMyRecords(uint256 offset, uint256 limit) external view returns (euint64[] memory, euint32[] memory) {
        EncRecord[] storage list = _records[msg.sender];
        if (offset >= list.length) {
            return (new euint64[](0), new euint32[](0));
        }
        uint256 endExclusive = offset + limit;
        if (endExclusive > list.length) {
            endExclusive = list.length;
        }
        uint256 n = endExclusive - offset;
        euint64[] memory outTs = new euint64[](n);
        euint32[] memory outWeather = new euint32[](n);
        for (uint256 i = 0; i < n; i++) {
            EncRecord storage r = list[offset + i];
            outTs[i] = r.ts;
            outWeather[i] = r.weather;
        }
        return (outTs, outWeather);
    }
}


