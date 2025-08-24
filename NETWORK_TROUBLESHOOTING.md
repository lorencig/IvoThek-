# 🔧 Network Connectivity Troubleshooting Guide

## 🚨 Problem: 0 Books Found on Network PCs

If users can see the shared folder but the app shows "0 books found", follow these steps:

## 🔍 Step 1: Test Network Connectivity

1. **Open the app** on the network PC
2. **Click "Enter Library"** to go to the library view
3. **Click "Test Network"** button (blue button with network icon)
4. **Check the results** - this will show which network paths are accessible

## 🛠️ Step 2: Common Solutions

### **Solution A: Check Server Name Resolution**
- The app tries these paths:
  - `\\Ivodentserver\d`
  - `\\Ivodentserver\d\`
  - `\\Ivodentserver\d$`
  - `\\Ivodentserver\d$\`

### **Solution B: Use IP Address Instead**
If the server name doesn't work, try using the server's IP address:
1. **Find the server's IP address** (ask your network administrator)
2. **Modify the app** to use IP instead of server name
3. **Example**: `\\192.168.1.100\d` instead of `\\Ivodentserver\d`

### **Solution C: Check Windows Network Settings**
1. **Enable Network Discovery**:
   - Open Control Panel → Network and Sharing Center
   - Click "Change advanced sharing settings"
   - Turn on "Network discovery"
   - Turn on "File and printer sharing"

2. **Check Firewall Settings**:
   - Windows Defender Firewall → Allow an app through firewall
   - Make sure "File and Printer Sharing" is allowed

3. **Check Sharing Permissions**:
   - Right-click the shared folder on the server
   - Properties → Sharing → Advanced Sharing
   - Make sure "Share this folder" is checked
   - Click "Permissions" and ensure "Everyone" has "Read" access

## 🔧 Step 3: Manual Network Path Testing

### **Test from Command Prompt**
1. **Open Command Prompt** on the network PC
2. **Try these commands**:
   ```cmd
   dir \\Ivodentserver\d
   dir \\Ivodentserver\d\
   dir \\Ivodentserver\d$
   ```
3. **If these work**, the app should work too
4. **If these fail**, there's a network configuration issue

### **Test from File Explorer**
1. **Open File Explorer**
2. **In the address bar, type**:
   ```
   \\Ivodentserver\d
   ```
3. **Press Enter** - you should see the folder contents
4. **If you get an error**, note the exact error message

## 🚨 Step 4: Error Messages and Solutions

### **"Access Denied" Error**
- **Cause**: User doesn't have permission to access the folder
- **Solution**: Ask administrator to grant "Read" permission to "Everyone"

### **"Network Path Not Found" Error**
- **Cause**: Server name can't be resolved or path is incorrect
- **Solution**: Use IP address instead of server name

### **"The specified network name is no longer available"**
- **Cause**: Server is offline or network connection is unstable
- **Solution**: Check if server is running and network is stable

### **"Multiple connections to a server or shared resource"**
- **Cause**: Too many connections to the server
- **Solution**: Wait a few minutes and try again

## 🔧 Step 5: Advanced Solutions

### **Create a Network Drive**
1. **Map the network folder** as a drive letter:
   ```cmd
   net use Z: \\Ivodentserver\d
   ```
2. **Modify the app** to use `Z:\` instead of the network path

### **Use UNC Path with Credentials**
1. **Access with specific user account**:
   ```cmd
   net use \\Ivodentserver\d /user:username password
   ```

### **Check Server Configuration**
1. **Verify the server is running** the file sharing service
2. **Check if the folder is actually shared** (not just accessible locally)
3. **Ensure the share name is exactly "d"** (case sensitive)

## 📋 Step 6: Verification Checklist

- [ ] Server is running and accessible
- [ ] Network discovery is enabled on all PCs
- [ ] File sharing is enabled on the server
- [ ] Firewall allows file sharing
- [ ] User has read permission to the shared folder
- [ ] Network path is correct (test in Command Prompt)
- [ ] No antivirus software is blocking network access

## 🆘 Step 7: Get Help

If none of the above solutions work:

1. **Check Windows Event Viewer** for network-related errors
2. **Contact your network administrator** for server configuration help
3. **Try accessing the folder from a different PC** to isolate the issue
4. **Check if the issue is specific to certain PCs** or affects all network PCs

## 💡 Pro Tips

- **Always test network paths** in Command Prompt first
- **Use IP addresses** instead of server names when possible
- **Check permissions** - "Everyone" should have at least "Read" access
- **Restart the network service** if nothing else works:
  ```cmd
  net stop server
  net start server
  ```

## 🔗 Useful Commands

```cmd
# Test network connectivity
ping Ivodentserver

# List network shares
net view \\Ivodentserver

# Test folder access
dir \\Ivodentserver\d

# Map network drive
net use Z: \\Ivodentserver\d

# Check current connections
net use
```
