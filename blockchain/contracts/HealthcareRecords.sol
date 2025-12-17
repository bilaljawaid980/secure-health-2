// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract HealthcareRecords {
    struct Record {
        uint256 id;
        string contentHash; // IPFS or local storage hash of ENCRYPTED data
        address owner;
        uint256 timestamp;
    }

    struct Access {
        string encryptedSymmetricKey; // Encrypted with Doctor's Public Key
        bool hasAccess;
    }

    // Mapping from record ID to Record details
    mapping(uint256 => Record) public records;
    
    // Mapping from record ID to (viewer Address => Access Details)
    mapping(uint256 => mapping(address => Access)) public recordAccess;
    
    // Audit Log Events
    event RecordAdded(uint256 indexed recordId, address indexed owner, uint256 timestamp);
    event AccessGranted(uint256 indexed recordId, address indexed doctor, address indexed owner);
    event RecordAccessed(uint256 indexed recordId, address indexed accessor, uint256 timestamp);

    uint256 private _recordIds;

    modifier onlyRecordOwner(uint256 _recordId) {
        require(msg.sender == records[_recordId].owner, "Not the record owner");
        _;
    }

    function addRecord(string memory _contentHash) public {
        _recordIds++;
        uint256 newRecordId = _recordIds;
        records[newRecordId] = Record(newRecordId, _contentHash, msg.sender, block.timestamp);
        
        emit RecordAdded(newRecordId, msg.sender, block.timestamp);
    }

    function grantAccess(uint256 _recordId, address _doctor, string memory _encryptedSymmetricKey) public onlyRecordOwner(_recordId) {
        recordAccess[_recordId][_doctor] = Access(_encryptedSymmetricKey, true);
        emit AccessGranted(_recordId, _doctor, msg.sender);
    }

    function revokeAccess(uint256 _recordId, address _doctor) public onlyRecordOwner(_recordId) {
        recordAccess[_recordId][_doctor].hasAccess = false;
        // We don't delete the key string but setting hasAccess to false allows the check to fail
        // In reality, revoking access is hard if they already copied the key, but this stops future on-chain retrieval.
    }

    // Retrieve record hash and encrypted key (if applicable)
    // Retrieve record hash and encrypted key (if applicable)
    // Modified to VIEW to preventing transaction spam on frontend listing
    function getRecord(uint256 _recordId) public view returns (string memory contentHash, string memory encryptedSymmetricKey, address owner, uint256 timestamp) {
        Record memory record = records[_recordId];
        
        bool isOwner = msg.sender == record.owner;
        bool hasAccess = recordAccess[_recordId][msg.sender].hasAccess;
        
        require(isOwner || hasAccess, "Access denied");
        
        // IMMUTABLE AUDIT TRAIL
        // emit RecordAccessed(_recordId, msg.sender, block.timestamp); // Cannot emit in view function
        
        string memory key = "";
        if (hasAccess) {
            key = recordAccess[_recordId][msg.sender].encryptedSymmetricKey;
        }
        
        return (record.contentHash, key, record.owner, record.timestamp);
    }
    
    // View function to check permissions without logging (for UI checks)
    function canAccess(uint256 _recordId, address _user) public view returns (bool) {
        return (msg.sender == records[_recordId].owner) || recordAccess[_recordId][_user].hasAccess;
    }

    function getRecordCount() public view returns (uint256) {
        return _recordIds;
    }

    // Explicitly log access (called by frontend when user clicks "Decrypt")
    // This restores the Audit Trail without spamming popups on list view
    function logAccess(uint256 _recordId) public {
        require(canAccess(_recordId, msg.sender), "Access denied");
        emit RecordAccessed(_recordId, msg.sender, block.timestamp);
    }
}
