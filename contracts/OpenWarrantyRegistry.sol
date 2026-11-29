// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title OpenWarrantyRegistry
/// @notice Append-only commitment registry for consumer warranty records on Arc Testnet.
/// @dev Supply only opaque keys and hashes, never personal data or directly identifying values.
///      All inputs, stored records, controller addresses, and emitted logs are public.
///      A controller manages the digital record; it is not proof of legal ownership of
///      the physical product. The first caller anchoring a product becomes its controller;
///      this registry does not authenticate that caller's relationship to the product.
///      Transfer of control and physical-product ownership transfer are intentionally
///      out of scope. There is no owner, administrator, upgrade mechanism, or deletion.
contract OpenWarrantyRegistry {
    /// @notice An immutable event commitment and its position in a product's hash-chain.
    /// @dev Unknown event keys return a zeroed struct. Existence is tracked internally
    ///      by the nonzero controller rather than by the timestamp.
    struct AnchoredEvent {
        bytes32 productKey;
        bytes32 commitment;
        bytes32 prevEventKey;
        uint32 version;
        uint8 eventType;
        uint64 anchoredAt;
        address controller;
    }

    error ZeroProductKey();
    error ZeroEventKey();
    error ZeroCommitment();
    error InvalidEventType(uint8 eventType);
    error EventAlreadyExists(bytes32 eventKey);
    error UnauthorizedController(address caller, address controller);
    error EventCountOverflow(bytes32 productKey);
    error InvalidVersion(uint32 expected, uint32 supplied);
    error InvalidPreviousEventKey(bytes32 expected, bytes32 supplied);

    /// @notice Emitted when a commitment is appended to a product's event chain.
    /// @param productKey Opaque product identifier.
    /// @param eventKey Globally unique opaque event identifier.
    /// @param commitment Hash committing to the off-chain record.
    /// @param prevEventKey Previous event key, or zero for the first event.
    /// @param version Sequential one-based event number for the product.
    /// @param eventType Event category, in the range 0 through 7.
    /// @param controller Account managing the digital record, not proof of legal ownership.
    /// @param timestamp Block timestamp when anchored, expressed as uint64 seconds.
    event EventAnchored(
        bytes32 indexed productKey,
        bytes32 indexed eventKey,
        bytes32 commitment,
        bytes32 prevEventKey,
        uint32 version,
        uint8 eventType,
        address indexed controller,
        uint64 timestamp
    );

    mapping(bytes32 => AnchoredEvent) private _events;
    mapping(bytes32 => address) private _controllers;
    mapping(bytes32 => uint32) private _eventCounts;
    mapping(bytes32 => bytes32) private _lastEventKeys;

    /// @notice Append a commitment to a product's strict, sequential event chain.
    /// @dev The first successful caller claims permanent control of the digital record.
    ///      Later events require that same controller; control transfer is intentionally
    ///      out of scope. No event can be overwritten or removed. Category values are
    ///      descriptive only and do not enforce a product lifecycle or archive lock.
    /// @param productKey Nonzero opaque product identifier; never personal data.
    /// @param eventKey Nonzero, globally unused opaque event identifier.
    /// @param commitment Nonzero hash of the off-chain record; never plaintext personal data.
    /// @param prevEventKey Current last event key, or zero for the first event.
    /// @param version Current event count plus one; the first event must have version 1.
    /// @param eventType 0 PRODUCT_REGISTERED, 1 PURCHASE_RECORDED, 2 WARRANTY_CREATED,
    ///        3 WARRANTY_UPDATED, 4 REPAIR_RECORDED, 5 DOCUMENT_ADDED,
    ///        6 RECORD_CORRECTED, 7 PRODUCT_ARCHIVED.
    function anchorEvent(
        bytes32 productKey,
        bytes32 eventKey,
        bytes32 commitment,
        bytes32 prevEventKey,
        uint32 version,
        uint8 eventType
    ) external {
        if (productKey == bytes32(0)) revert ZeroProductKey();
        if (eventKey == bytes32(0)) revert ZeroEventKey();
        if (commitment == bytes32(0)) revert ZeroCommitment();
        if (eventType > 7) revert InvalidEventType(eventType);
        if (_events[eventKey].controller != address(0)) revert EventAlreadyExists(eventKey);

        address controller = _controllers[productKey];
        if (controller != address(0) && msg.sender != controller) {
            revert UnauthorizedController(msg.sender, controller);
        }

        uint32 count = _eventCounts[productKey];
        if (count == type(uint32).max) revert EventCountOverflow(productKey);
        uint32 nextVersion = count + 1;
        if (version != nextVersion) revert InvalidVersion(nextVersion, version);

        bytes32 lastEventKey = _lastEventKeys[productKey];
        if (prevEventKey != lastEventKey) {
            revert InvalidPreviousEventKey(lastEventKey, prevEventKey);
        }

        uint64 timestamp = uint64(block.timestamp);
        _events[eventKey] = AnchoredEvent({
            productKey: productKey,
            commitment: commitment,
            prevEventKey: prevEventKey,
            version: version,
            eventType: eventType,
            anchoredAt: timestamp,
            controller: msg.sender
        });
        if (controller == address(0)) _controllers[productKey] = msg.sender;
        _eventCounts[productKey] = nextVersion;
        _lastEventKeys[productKey] = eventKey;

        emit EventAnchored(
            productKey, eventKey, commitment, prevEventKey, version, eventType, msg.sender, timestamp
        );
    }

    /// @notice Return the event for an opaque key, or a zeroed struct if unknown.
    /// @param eventKey Opaque event identifier to look up.
    /// @return The anchored event; an unknown event has anchoredAt equal to zero.
    function getEvent(bytes32 eventKey) external view returns (AnchoredEvent memory) {
        return _events[eventKey];
    }

    /// @notice Return the digital-record controller, or address(0) if never anchored.
    /// @dev This account is not proof of legal ownership of the physical product.
    function controllerOf(bytes32 productKey) external view returns (address) {
        return _controllers[productKey];
    }

    /// @notice Return the number of anchored events, or zero if never anchored.
    function eventCountOf(bytes32 productKey) external view returns (uint32) {
        return _eventCounts[productKey];
    }

    /// @notice Return the latest event key, or bytes32(0) if never anchored.
    function lastEventKeyOf(bytes32 productKey) external view returns (bytes32) {
        return _lastEventKeys[productKey];
    }
}
